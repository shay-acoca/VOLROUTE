/**
 * VOLTROUTE AI — the scroll film. A sticky full-screen stage: the WebGL film (or pre-rendered
 * stills when WebGL is unavailable or motion is reduced), the map scene, and the text, labels and
 * HUD laid over it. Everything reads the same scroll progress, so scrolling back rewinds it.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useT } from '../lib/i18n';
import { liteMode } from '../lib/prefs';
import { FILM_COPY, fill } from './copy';
import { at, filmState, sceneAt, socCurve, SCENES, TOTAL_WEIGHT, window4, type FilmState, type SceneId } from './timeline';
import { DEMO_CAR, ROUTE, scenario, START_SOC } from './story';
import { RouteMap, type Subscribe } from './RouteMap';
import type { AnchorName, Film as FilmEngine, Quality } from './engine';
import { filmSound } from './sound';

type Mark = [SceneId, number];

/** Opacity of a block shown between two marks, with short fades. */
const fade = (p: number, a: Mark, b: Mark, f = 0.07) => window4(p, a, [a[0], a[1] + f], [b[0], b[1] - f], b);

export const reducedMotion = () => {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Pick a starting quality from the device; the engine lowers it further if frames are slow. */
function initialQuality(): Quality {
  const forced = new URLSearchParams(location.search).get('quality');
  if (forced === 'high' || forced === 'medium' || forced === 'low') return forced;
  try {
    if (localStorage.getItem('voltroute:lite') === '1') return 'low';
  } catch {
    /* ignore */
  }
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return 'low';
  const c = document.createElement('canvas');
  const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
  const ext = gl?.getExtension('WEBGL_debug_renderer_info');
  const name = gl ? String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  if (/swiftshader|llvmpipe|softpipe|software/i.test(name)) return 'low';
  const small = Math.min(screen.width, screen.height) < 820;
  if (small || (nav.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 4) return 'medium';
  return 'high';
}

const POSTERS = SCENES.map((s, i) => ({ id: s.id, src: `/film/${String(i + 1).padStart(2, '0')}-${s.id}.webp` }));

export function Film({ start = true }: { start?: boolean }) {
  const { lang } = useT();
  const c = FILM_COPY[lang] ?? FILM_COPY.en;
  // Hebrew and Arabic titles rise word by word: Arabic letters must stay joined
  const rtl = lang === 'he' || lang === 'ar';
  const story = useMemo(() => scenario(), []);
  const socAt = useMemo(() => socCurve(START_SOC, story.alertSoc, story.arrivalSoc, 80), [story]);
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<FilmEngine | null>(null);
  const [mode] = useState<'3d' | 'stills'>(() => (webglAvailable() && !reducedMotion() ? '3d' : 'stills'));
  const [loaded, setLoaded] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [quality, setQuality] = useState<Quality>(() => (typeof window === 'undefined' ? 'high' : initialQuality()));
  const [mapActive, setMapActive] = useState(false);
  const [clean] = useState(() => typeof window !== 'undefined' && new URLSearchParams(location.search).get('capture') === 'clean');
  const [small] = useState(() => typeof window !== 'undefined' && matchMedia('(max-width: 639px)').matches);
  const mapOn = useRef(false);
  const listeners = useRef(new Set<(p: number, s: FilmState) => void>());
  const subscribe = useCallback<Subscribe>((cb) => {
    listeners.current.add(cb);
    return () => listeners.current.delete(cb);
  }, []);
  const lite = quality === 'low';
  const use3d = mode === '3d' && !failed;

  // engine
  useEffect(() => {
    if (!use3d || !start || !canvas.current) return;
    let live = true;
    let film: FilmEngine | undefined;
    // the first still is on screen already: boot the 3D when the browser is idle
    const idle = new Promise<void>((resolve) => ('requestIdleCallback' in window ? requestIdleCallback(() => resolve(), { timeout: 1200 }) : setTimeout(resolve, 300)));
    idle
      .then(() => import('./engine'))
      .then(({ createFilm }) => {
        if (!live || !canvas.current) return;
        film = createFilm(canvas.current, {
          quality,
          reducedMotion: reducedMotion(),
          socAt,
          onLoad: (f) => setLoaded(f),
          onQualityDrop: (q) => setQuality(q),
          onFail: () => setFailed(true),
          fixedQuality: new URLSearchParams(location.search).has('capture'),
        });
        engine.current = film;
        // ?capture exposes the engine to the poster/screenshot script (scripts/capture-film.mjs)
        if (new URLSearchParams(location.search).has('capture')) Object.assign(window, { __film: film, __filmAt: at });
        film.ready.then(() => live && setReady(true), () => live && setFailed(true));
      })
      .catch(() => setFailed(true));
    return () => {
      live = false;
      film?.dispose();
      engine.current = null;
      setReady(false);
    };
    // the engine is rebuilt only when the user switches lite mode
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [use3d, lite, start]);

  // one loop: scroll → progress → engine, overlays, map
  const overlay = useRef<{ el: HTMLElement; a: Mark; b: Mark; f?: number; slide?: number; title?: HTMLElement | null }[]>([]);
  const labels = useRef<{ el: HTMLElement; name: AnchorName; a: Mark; b: Mark }[]>([]);
  const hud = useRef<Record<string, HTMLElement | null>>({});
  const posters = useRef<(HTMLImageElement | null)[]>([]);
  useEffect(() => {
    let raf = 0;
    let lastP = -1;
    let anchors: ((n: AnchorName) => { x: number; y: number; visible: boolean }) | undefined;
    // label text sizes, measured once per language (this effect reruns when it changes)
    const sizes = new WeakMap<HTMLElement, [number, number]>();
    let soundP = 0;
    engine.current?.onFrame((_s, anchor) => (anchors = anchor));
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const el = section.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const travel = r.height - innerHeight;
      const p = travel > 0 ? Math.min(1, Math.max(0, -r.top / travel)) : 0;
      if (r.bottom < -50 || r.top > innerHeight + 50) {
        filmSound.update(null);
        return;
      }
      engine.current?.setProgress(p);
      if (engine.current && !anchors) engine.current.onFrame((_s, anchor) => (anchors = anchor));
      const s = filmState(p, socAt);
      if (!mapOn.current && p > at('motion', 0.4)) {
        mapOn.current = true;
        setMapActive(true);
      }
      for (const cb of listeners.current) cb(p, s);
      // the air rushes a little louder while the page moves
      filmSound.update(s, Math.abs(p - soundP) * 60, p >= soundP);
      soundP = p;
      if (Math.abs(p - lastP) > 1e-5 || anchors) {
        for (const o of overlay.current) {
          const v = fade(p, o.a, o.b, o.f);
          o.el.style.opacity = v.toFixed(3);
          o.el.style.visibility = v < 0.005 ? 'hidden' : 'visible';
          if (o.slide) o.el.style.transform = `translate3d(0, ${((1 - v) * o.slide).toFixed(1)}px, 0)`;
          // the title opens up as it arrives: the font's width axis goes from normal to extended
          // the letters rise one after the other as the block arrives, and drop back when it leaves
          if (o.title) o.title.style.setProperty('--v', Math.min(1, v * 1.08).toFixed(3));
        }
        // labels in list order; one that would cover a label already placed stays hidden
        const placed: number[][] = [];
        for (const l of labels.current) {
          const v = fade(p, l.a, l.b, 0.04);
          const pos = anchors?.(l.name);
          // a label never sits under the header and controls or against the screen edges
          const inside = !!pos && pos.y > 112 && pos.y < innerHeight - 28 && pos.x > 24 && pos.x < innerWidth - 24;
          let show = v > 0.005 && !!pos?.visible && inside;
          const left = !!pos && pos.x > innerWidth * 0.62;
          // the hairline climbs to the name; near the top of the screen it drops instead
          const stem = innerWidth < 640 ? 40 : 64;
          const down = !!pos && pos.y - stem - 40 < 112;
          if (show && pos) {
            let size = sizes.get(l.el);
            if (!size) {
              const t = l.el.lastElementChild as HTMLElement | null;
              size = [t?.offsetWidth ?? 140, t?.offsetHeight ?? 40];
              sizes.set(l.el, size);
            }
            const [w, h] = size;
            const x0 = left ? pos.x - w : pos.x;
            const y0 = down ? pos.y + stem : pos.y - stem - h;
            const box = [x0 - 8, y0 - 4, x0 + w + 8, y0 + h + 4];
            if (placed.some((o) => box[0]! < o[2]! && box[2]! > o[0]! && box[1]! < o[3]! && box[3]! > o[1]!)) show = false;
            else placed.push(box);
          }
          l.el.style.visibility = show ? 'visible' : 'hidden';
          if (show && pos) {
            l.el.style.setProperty('--stem', `${stem}px`);
            l.el.classList.toggle('is-down', down);
            l.el.classList.toggle('is-left', left);
            l.el.style.opacity = v.toFixed(3);
            l.el.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0)`;
          }
        }
        hudWrite(s, p);
        if (mode === 'stills') {
          const i = sceneAt(p).index;
          posters.current.forEach((img, k) => img && (img.style.opacity = k === i ? '1' : '0'));
        }
        lastP = p;
      }
    };
    const fmt = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : lang);
    const fmt1 = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const fmt2 = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const set = (k: string, v: string) => {
      const e = hud.current[k];
      if (e && e.textContent !== v) e.textContent = v;
    };
    const hudWrite = (s: FilmState, p: number) => {
      const soc = Math.round(s.soc);
      set('speed', String(Math.round(s.speed)).padStart(3, '0'));
      set('soc', `${soc}`);
      set('soc2', `${soc}`);
      set('range', `${fmt.format(Math.round((DEMO_CAR.usableKwh * s.soc) / 100 / (DEMO_CAR.highwayKwh100 / 100)))} km`);
      set('cons', s.speed > 5 ? fmt1.format(DEMO_CAR.highwayKwh100 + Math.sin(p * 400) * 0.4) : '—');
      // the tunnel: wind speed while it rises, then the measured coefficient
      const measured = s.measure >= 0.5;
      set('wind', measured ? `Cd ${fmt2.format(DEMO_CAR.dragCd)}` : `${String(Math.round(s.wind)).padStart(3, '0')} km/h`);
      set('windLabel', measured ? c.cd : c.wind);
      const z = Math.round(Math.max(0, Math.min(1, (2.65 - s.scanZ) / 4.85)) * 4340);
      set('scan', `${fmt.format(z)} mm`);
      const added = Math.max(0, ((s.soc - story.arrivalSoc) / 100) * DEMO_CAR.usableKwh);
      set('added', fmt.format(Math.round(added * 10) / 10));
      const left = Math.max(0, Math.round(story.charge.minutes * (1 - (s.soc - story.arrivalSoc) / (80 - story.arrivalSoc))));
      set('left', String(left));
      set('kw', s.chargeFlow > 0.05 ? `${Math.round(story.kw - (s.soc > 60 ? (s.soc - 60) * 2.2 : 0))} kW` : '—');
      const bar = hud.current.bar;
      if (bar) bar.style.transform = `scaleX(${(s.soc / 100).toFixed(3)})`;
      const bar2 = hud.current.bar2;
      if (bar2) bar2.style.transform = `scaleX(${(s.soc / 100).toFixed(3)})`;
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [ready, mode, socAt, story, lang, c.wind, c.cd]);

  // registration helpers
  const ov = (a: Mark, b: Mark, slide = 18, f?: number) => (el: HTMLElement | null) => {
    if (!el) return;
    overlay.current = overlay.current.filter((o) => o.el.isConnected && o.el !== el);
    overlay.current.push({ el, a, b, slide, f, title: el.querySelector<HTMLElement>('.film-title') });
  };
  const lb = (name: AnchorName, a: Mark, b: Mark) => (el: HTMLElement | null) => {
    if (!el) return;
    labels.current = labels.current.filter((o) => o.el.isConnected && o.el !== el);
    labels.current.push({ el, name, a, b });
  };
  const hk = (k: string) => (el: HTMLElement | null) => {
    hud.current[k] = el;
  };

  // lite mode is chosen here or in the menu (lib/prefs); the film applies it and reports its own drops
  useEffect(
    () =>
      liteMode.subscribe((on, chosen) => {
        if (chosen) setQuality(on ? 'low' : initialQuality() === 'low' ? 'medium' : initialQuality());
      }),
    [],
  );
  useEffect(() => liteMode.report(lite), [lite]);
  const toggleLite = () => liteMode.choose(!lite);

  // a straight cut to the app: scrolling twenty screens smoothly would play the whole film on the way
  const skip = () => {
    const el = document.getElementById('after-film');
    if (!el) return;
    el.scrollIntoView({ behavior: 'instant' });
    el.focus({ preventScroll: true });
  };

  const nf = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : lang);
  const labelsAt: [AnchorName, string, Mark, Mark][] = [
    ['frontMotor', c.labels.frontMotor!, ['xray', 0.22], ['xray', 0.98]],
    ['pack', c.labels.pack!, ['xray', 0.34], ['xray', 0.98]],
    ['cabin', c.labels.cabin!, ['xray', 0.42], ['xray', 0.98]],
    ['rearMotor', c.labels.rearMotor!, ['xray', 0.6], ['xray', 0.98]],
    ['door', c.labels.door!, ['explode', 0.45], ['explode', 0.98]],
    ['seats', c.labels.seats!, ['explode', 0.5], ['explode', 0.98]],
    ['wheel', c.labels.wheel!, ['explode', 0.5], ['explode', 0.98]],
    ['suspension', c.labels.suspension!, ['explode', 0.55], ['explode', 0.98]],
    ['chassis', c.labels.chassis!, ['explode', 0.6], ['explode', 0.98]],
    ['cooling', c.labels.cooling!, ['explode', 0.62], ['explode', 0.98]],
    ['cells', c.labels.cells!, ['battery', 0.4], ['battery', 0.7]],
    ['bms', c.labels.bms!, ['battery', 0.42], ['battery', 0.7]],
    ['inverter', c.labels.inverter!, ['battery', 0.7], ['battery', 0.98]],
    ['cables', c.labels.cables!, ['battery', 0.72], ['battery', 0.98]],
    ['port', c.labels.port!, ['powerup', 0.4], ['powerup', 0.56]],
  ];

  const split = (t: string) => t.split(' · ');

  return (
    <section ref={section} id="film" aria-label="VOLTROUTE AI, the film" className="relative bg-[#030405]" style={{ height: `${TOTAL_WEIGHT * 82 + 100}svh` }}>
      <div className="sr-only">
        <h1>VOLTROUTE AI: {c.s1.title}</h1>
        <p>{c.s1.text}</p>
        <h2>{c.s2.title}</h2>
        <p>{c.s2.text} {c.s2.specs.map(([v, l]) => `${v} ${l}`).join(', ')} ({c.demo}).</p>
        <h2>{c.s3.title}</h2>
        <p>{c.s3.text}</p>
        <h2>{c.s4.title}</h2>
        <p>{c.s4.text}</p>
        <h2>{c.s5.title}</h2>
        <ol>{c.s5.steps.map(([h, t]) => <li key={h}>{h}: {t}</li>)}</ol>
        <h2>{c.s6.title}</h2>
        <p>{c.s6.text}</p>
        <h2>{c.s7.title}</h2>
        <p>{c.s7.text}</p>
        <h2>{c.s8.title}</h2>
        <h2>{c.s9.title}</h2>
        <p>{c.s9.text}</p>
        <h2>{c.s10.title}</h2>
        <p>{c.s10.text}</p>
      </div>
      <div ref={stage} className={`film-stage sticky top-0 h-svh w-full overflow-hidden bg-[#030405] ${clean ? 'film-clean' : ''}`}>
        {/* picture */}
        {use3d ? (
          <canvas ref={canvas} data-testid="ev3d" role="img" aria-label="Real-time 3D film of the VOLTROUTE GT concept, driven by the scroll" className="absolute inset-0 block h-full w-full" />
        ) : (
          <div className="absolute inset-0" data-testid="film-stills">
            {POSTERS.map((ps, i) => (
              <img key={ps.id} ref={(el) => { posters.current[i] = el; }} src={ps.src} alt="" loading={i < 2 ? 'eager' : 'lazy'} className="absolute inset-0 h-full w-full object-cover transition-opacity duration-700" style={{ opacity: i === 0 ? 1 : 0 }} />
            ))}
          </div>
        )}
        {use3d && (
          <div className={`pointer-events-none absolute inset-0 grid place-items-center transition-opacity duration-1000 ${ready ? 'invisible opacity-0' : 'opacity-100'}`}>
            <img src="/film/00-start.webp" alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />
            <div className="relative mt-auto mb-12 text-center">
              <p className="film-mono">{c.loading}</p>
              <span className="mx-auto mt-3 block h-px w-48 overflow-hidden bg-titanium/20"><span className="block h-full origin-left bg-electric transition-transform" style={{ transform: `scaleX(${loaded})` }} /></span>
            </div>
          </div>
        )}

        {/* map scene */}
        <Fader subscribe={subscribe} k="map">
          <RouteMap subscribe={subscribe} active={mapActive} />
        </Fader>

        {/* air in the tunnel: fine streaks across the picture, faster as the wind rises */}
        {use3d && !reducedMotion() && <Streaks subscribe={subscribe} lite={lite} />}

        {/* 3D annotations: name, then the figure */}
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {labelsAt.map(([name, text, a, b], k) => {
            const [head, ...rest] = split(text);
            // numbered within its scene, the way a cutaway drawing calls out its parts
            const n = labelsAt.slice(0, k + 1).filter((l) => l[2][0] === a[0]).length;
            return (
              <div key={name} ref={lb(name, a, b)} className="film-label" style={{ visibility: 'hidden' }}>
                <span className="film-label__stem" />
                <span className="film-label__dot" />
                <span className="film-label__text">
                  <span className="film-label__k">{String(n).padStart(2, '0')} · {head}</span>
                  {rest.length > 0 && <span className="film-label__v">{rest.join(', ')}</span>}
                </span>
              </div>
            );
          })}
        </div>

        {/* scene text */}
        <div className="film-copy pointer-events-none absolute inset-0 text-ice">
          {/* 01 */}
          <Block r={ov(['intro', 0.1], ['intro', 0.78], 14, 0.1)} className="justify-end pb-[max(3rem,env(safe-area-inset-bottom))] lg:pb-16">
            <Title text={c.s1.title} words={rtl} />
            <p className="film-lede">{c.s1.text}</p>
          </Block>
          <div ref={ov(['intro', 0.72], ['design', 0.14], 10)} className="absolute inset-x-0 top-[18%] text-center" aria-hidden>
            <p className="film-logo">VOLTROUTE<span className="text-electric"> AI</span></p>
          </div>
          <div ref={ov(['intro', 0], ['intro', 0.3], 0)} className="absolute bottom-10 end-6 flex flex-col items-center gap-2 lg:end-10" aria-hidden>
            <span className="film-mono">{c.scroll}</span>
            <span className="film-scrollcue" />
          </div>
          {/* 02 */}
          <Block r={ov(['design', 0.04], ['design', 0.3])} className="justify-start pt-32 lg:pt-28">
            <Title text={c.s2.title} words={rtl} />
          </Block>
          {/* while the wind rises: one statement at the bottom, the tunnel's readings in the corner */}
          <Block r={ov(['design', 0.28], ['design', 0.62])} className="justify-end pb-12 lg:pb-16">
            <p className="film-statement">{c.s2.text}</p>
            <p className="film-mono mt-3">{c.lab}</p>
          </Block>
          <div ref={ov(['design', 0.2], ['design', 0.72], 0)} className="absolute end-6 top-36 text-end lg:end-10 lg:top-32" aria-hidden>
            <p className="film-mono"><span ref={hk('windLabel')}>{c.wind}</span></p>
            <p className="film-mono"><b ref={hk('wind')}>030 km/h</b></p>
          </div>
          <dl ref={ov(['design', 0.64], ['design', 0.97])} className="film-specs absolute inset-x-0 bottom-8 mx-auto grid max-w-[1440px] grid-cols-2 gap-x-6 gap-y-4 px-6 sm:flex sm:gap-12 lg:bottom-12 lg:px-10" aria-hidden>
            {c.s2.specs.map(([v, l], i) => (
              <div key={v}>
                <dt className="film-spec__v">{v}</dt>
                <dd className="film-spec__l">{l}{i === 0 && <Note>{c.demo}</Note>}</dd>
              </div>
            ))}
          </dl>
          {/* 03 */}
          <Block r={ov(['xray', 0.02], ['xray', 0.42])} className="justify-start pt-32 lg:pt-28">
            <Title text={c.s3.title} words={rtl} />
            <p className="film-lede">{c.s3.text}</p>
          </Block>
          <div ref={ov(['xray', 0.06], ['xray', 0.8], 0)} className="absolute bottom-8 end-6 text-end lg:bottom-10 lg:end-10" aria-hidden>
            <p className="film-mono">{c.s3.scan} · <b ref={hk('scan')}>0000 mm</b></p>
          </div>
          {/* 04 */}
          <Block r={ov(['explode', 0.04], ['explode', 0.45])} className="justify-start pt-32 lg:pt-28">
            <Title text={c.s4.title} words={rtl} />
            <p className="film-lede">{c.s4.text}</p>
          </Block>
          {/* 05 */}
          <Block r={ov(['battery', 0.04], ['battery', 0.3])} className="justify-start pt-32 lg:pt-28">
            <Title text={c.s5.title} words={rtl} />
          </Block>
          <div ref={ov(['battery', 0.3], ['battery', 0.99], 10)} className="absolute start-6 top-32 lg:start-10 lg:top-28" aria-hidden>
            <p className="film-readout">{nf.format(DEMO_CAR.cells)} <span className="text-titanium">cells, 4680</span></p>
            <p className="mt-1 text-sm text-titanium">{DEMO_CAR.layout}, {DEMO_CAR.nominalV} V, {DEMO_CAR.grossKwh} kWh <Note>{c.demo}</Note></p>
          </div>
          <ol className="absolute inset-x-0 bottom-8 mx-auto grid max-w-[1440px] gap-4 px-6 sm:grid-cols-2 lg:bottom-12 lg:grid-cols-4 lg:px-10" aria-hidden>
            {c.s5.steps.map(([h, t], i) => (
              <li key={h} ref={small ? ov(['battery', 0.28 + i * 0.17], ['battery', 0.28 + (i + 1) * 0.17 + (i === 3 ? 0.04 : 0)]) : ov(['battery', 0.3 + i * 0.12], ['battery', 0.99])} className="film-step max-sm:absolute max-sm:inset-x-6 max-sm:bottom-0">
                <p className="text-sm font-medium"><span className="me-2 text-electric">{i + 1}</span>{h}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-ice/80">{t}</p>
              </li>
            ))}
          </ol>
          {/* 06 */}
          <Block r={ov(['reassembly', 0.1], ['reassembly', 0.95])} className="justify-end pb-12 lg:pb-16">
            <Title text={c.s6.title} words={rtl} />
            <p className="film-lede">{c.s6.text}</p>
          </Block>
          {/* 07 */}
          <Block r={ov(['motion', 0.08], ['motion', 0.46])} className="justify-start pt-32 lg:pt-28">
            <Title text={c.s7.title} words={rtl} />
            <p className="film-lede">{c.s7.text}</p>
          </Block>
          <div ref={ov(['motion', 0.2], ['routing', 0.2], 12)} className="absolute inset-x-0 bottom-8 mx-auto flex max-w-[1440px] items-end justify-between gap-6 px-6 lg:bottom-10 lg:px-10" aria-hidden>
            <div>
              <p className="film-num"><span ref={hk('speed')}>000</span></p>
              <p className="film-spec__l">{c.s7.speed}</p>
            </div>
            <div className="hidden gap-10 sm:flex">
              <Stat label={c.s7.range} value={<span ref={hk('range')}>—</span>} />
              <Stat label={c.s7.cons} value={<span ref={hk('cons')}>—</span>} />
            </div>
            <div className="w-40 sm:w-56">
              <div className="flex items-baseline justify-between"><span className="film-spec__l !mt-0">{c.s7.battery}</span><span className="film-readout"><span ref={hk('soc')}>—</span> %</span></div>
              <div className="mt-2 h-[3px] w-full overflow-hidden rounded bg-titanium/20"><div ref={hk('bar')} className="h-full origin-left bg-electric" /></div>
              <p className="mt-2 text-end"><Note>{c.demo}</Note></p>
            </div>
          </div>
          {/* 08 */}
          <Block r={ov(['routing', 0.2], ['routing', 0.5])} className="justify-start pt-32 lg:pt-28">
            <Title text={c.s8.title} words={rtl} />
          </Block>
          <div ref={ov(['routing', 0.36], ['routing', 0.98])} className="pointer-events-auto absolute inset-x-4 bottom-6 sm:inset-x-auto sm:end-6 sm:w-[380px] lg:bottom-10 lg:end-10">
            <div className="film-panel p-4 sm:p-5">
              <p className="flex items-center gap-2 text-sm text-amber"><span className="inline-block h-1.5 w-1.5 rounded-full bg-amber" />{fill(c.s8.alert, { soc: story.alertSoc })}</p>
              <p className="film-route-extra mt-2 text-sm leading-relaxed text-ice/85 max-sm:text-[13px]">{fill(c.s8.why, { km: nf.format(Math.round(story.toStation + story.legB)), direct: story.directSoc })}</p>
              <div className="mt-4 border-t border-titanium/10 pt-4">
                <p className="text-xs text-electric">{c.s8.pick}</p>
                <p className="mt-1 text-lg font-medium">{ROUTE.station.name}, Karmiel</p>
                <p className="text-sm text-titanium">{ROUTE.station.sockets}<span className="text-titanium/70">, {c.osm}</span></p>
                <dl className="mt-3 grid grid-cols-3 gap-3">
                  <div><dt className="text-[11px] text-titanium">km</dt><dd className="film-readout">{nf.format(story.toStation)}</dd></div>
                  <div><dt className="text-[11px] text-titanium">{c.s8.arrive}</dt><dd className="film-readout">{story.arrivalSoc} %</dd></div>
                  <div><dt className="text-[11px] text-titanium">{c.s8.charge}</dt><dd className="film-readout">{story.charge.minutes} min</dd></div>
                </dl>
                <p className="mt-3 text-[11px] text-titanium"><Note tone="estimate">{c.estimate}</Note> <Note>{c.demo}</Note></p>
              </div>
              <p className="film-route-extra mt-3 hidden text-[12px] leading-relaxed text-titanium sm:block">{c.s8.checks}</p>
              <Link to={`/map?soc=${story.alertSoc}`} className="mt-3 inline-flex text-sm text-electric underline-offset-4 hover:underline">{c.s8.open}</Link>
            </div>
          </div>
          {/* 09 */}
          <Block r={ov(['powerup', 0.2], ['powerup', 0.5])} className="justify-start pt-32 lg:pt-28">
            <Title text={c.s9.title} words={rtl} />
            <p className="film-lede">{c.s9.text}</p>
          </Block>
          <div ref={ov(['powerup', 0.55], ['never', 0.1], 12)} className="absolute inset-x-0 bottom-8 mx-auto flex max-w-[1440px] flex-col gap-4 px-6 sm:flex-row sm:items-end sm:justify-between lg:bottom-10 lg:px-10" aria-hidden>
            <div>
              <p className="film-num text-energy"><span ref={hk('soc2')}>—</span><span className="text-[0.4em]"> %</span></p>
              <div className="mt-2 h-[3px] w-48 overflow-hidden rounded bg-titanium/20"><div ref={hk('bar2')} className="h-full origin-left bg-energy" /></div>
            </div>
            <div className="grid grid-cols-3 gap-x-4 gap-y-2 sm:flex sm:flex-wrap sm:gap-x-8">
              <Stat label="DC" value={<span ref={hk('kw')}>—</span>} />
              <Stat label={c.s9.added} value={<span ref={hk('added')}>0</span>} />
              <Stat label={c.s9.left} value={<span ref={hk('left')}>—</span>} />
            </div>
            <p className="text-[11px]"><Note tone="estimate">{c.estimate}</Note> <Note>{c.demo}</Note></p>
          </div>
          {/* 10 */}
          <Block r={ov(['never', 0.05], ['never', 0.55])} className="justify-end pb-12 lg:pb-16">
            <Title text={c.s10.title} words={rtl} />
          </Block>
          <div ref={ov(['never', 0.5], ['never', 1], 24, 0.001)} className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <p className="film-logo">VOLTROUTE<span className="text-electric"> AI</span></p>
            <p className="mt-5 max-w-md text-base text-titanium">{c.s10.text}</p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Link to="/dashboard" className="btn btn-primary" data-testid="cta-explore">{c.s10.cta}</Link>
              <Link to="/map" className="btn btn-ghost bg-obsidian/40 backdrop-blur" data-testid="cta-stations">{c.s10.map}</Link>
            </div>
            <Attribution className="mt-10 max-w-md text-center" />
          </div>
        </div>

        {/* controls */}
        {/* phones: lite mode lives in the menu, so the two chips left fit on one line down to 320 px */}
        <div className="pointer-events-auto absolute end-4 top-20 flex items-center gap-2 whitespace-nowrap lg:end-10 [@media(max-height:500px)]:top-16">
          <SoundChip label={c.sound} title={c.soundLabel} volumeLabel={c.volume} />
          {use3d && <button type="button" onClick={toggleLite} aria-pressed={lite} className={`film-chip max-sm:!hidden ${lite ? 'film-chip--on' : ''}`} data-testid="lite-toggle">{c.lite}</button>}
          <button type="button" onClick={skip} className="film-chip" data-testid="skip-film">{c.skip}</button>
        </div>
        <Progress subscribe={subscribe} />
        <div ref={ov(['intro', 0], ['intro', 0.9], 0)} className="pointer-events-auto absolute bottom-3 end-6 hidden lg:block">
          <Attribution className="max-w-sm text-end" />
        </div>
        {failed && mode === '3d' && <p className="absolute bottom-2 start-3 text-[10px] text-titanium/70">3D unavailable here: showing stills.</p>}
      </div>
    </section>
  );
}

/** The CC BY credit for the car model, shown at the start and at the end of the film. */
function Attribution({ className = '' }: { className?: string }) {
  return (
    <p className={`text-[10px] leading-snug text-titanium/60 ${className}`} data-testid="film-attribution">
      VOLTROUTE GT is a concept, its figures are demo data. Car model “Car Concept” by Eric Chadwick (DGG), <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="underline">CC BY 4.0</a>, modified. <Link to="/credits" className="underline">Credits</Link>
    </p>
  );
}

/**
 * Sound on or off: four bars that breathe while it plays, and a volume slider next to it while it is
 * on (from tablet width up; phones have their own volume buttons). Both are remembered.
 */
function SoundChip({ label, title, volumeLabel }: { label: string; title: string; volumeLabel: string }) {
  const [on, setOn] = useState(filmSound.on);
  const [volume, setVolume] = useState(filmSound.volume);
  useEffect(() => filmSound.subscribe(setOn), []);
  return (
    <div className="flex items-center gap-2" data-sound-control>
      {on && (
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={Math.round(volume * 100)}
          onChange={(e) => {
            const v = Number(e.target.value) / 100;
            setVolume(v);
            filmSound.setVolume(v);
          }}
          aria-label={volumeLabel}
          title={`${volumeLabel} ${Math.round(volume * 100)} %`}
          className="film-volume hidden sm:block"
          data-testid="sound-volume"
        />
      )}
      <button type="button" onClick={() => filmSound.toggle()} aria-pressed={on} aria-label={title} title={title} className={`film-chip ${on ? 'film-chip--on' : ''}`} data-testid="sound-toggle">
        <span className="film-bars" aria-hidden><i /><i /><i /><i /></span>
        {label}
      </button>
    </div>
  );
}

/**
 * Air in the tunnel: thin streaks drawn on a 2D canvas over the picture. A few drift during the
 * opening; in the tunnel their number and speed follow the wind. Paused when nothing shows.
 */
function Streaks({ subscribe, lite }: { subscribe: Subscribe; lite: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const amount = useRef(0);
  const wind = useRef(30);
  useEffect(() => subscribe((_p, s) => {
    const intro = s.scene === 'intro' ? 0.35 * (1 - s.local) : 0;
    amount.current = Math.max(s.tunnel, intro);
    wind.current = s.scene === 'design' ? s.wind : 30;
  }), [subscribe]);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const count = lite ? 60 : 140;
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const lines = Array.from({ length: count }, () => ({ x: Math.random(), y: rnd(0.08, 0.92), len: rnd(0.03, 0.12), v: rnd(0.6, 1.4), a: rnd(0.12, 0.55) }));
    let raf = 0;
    let last = performance.now();
    let drawn = false;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const amt = amount.current;
      if (amt < 0.004) {
        if (drawn) {
          ctx.clearRect(0, 0, cv.width, cv.height);
          drawn = false;
        }
        return;
      }
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const w = Math.round(cv.clientWidth * dpr);
      const h = Math.round(cv.clientHeight * dpr);
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      const k = wind.current / 320; // 0.1 .. 1
      const speed = 0.08 + 1.5 * k;
      const shown = Math.round(count * Math.min(1, 0.35 + k));
      ctx.lineWidth = Math.max(1, dpr * 0.75);
      for (let i = 0; i < shown; i++) {
        const l = lines[i]!;
        l.x += dt * speed * l.v;
        if (l.x - l.len > 1) {
          l.x = -rnd(0, 0.2);
          l.y = rnd(0.08, 0.92);
        }
        const len = l.len * (0.6 + 1.6 * k);
        const x1 = l.x * w;
        const x0 = (l.x - len) * w;
        const y = l.y * h;
        const g = ctx.createLinearGradient(x0, y, x1, y);
        g.addColorStop(0, 'rgba(236,235,230,0)');
        g.addColorStop(1, `rgba(236,235,230,${(l.a * amt).toFixed(3)})`);
        ctx.strokeStyle = g;
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x1, y);
        ctx.stroke();
      }
      drawn = true;
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [lite]);
  return <canvas ref={ref} className="film-streaks" aria-hidden />;
}

/**
 * A scene title, split into letters (words in Hebrew and Arabic) that rise in turn: Film writes --v on
 * the title, each letter reads its own place (--i) out of the total (--n). Ends with a full stop.
 */
function Title({ text, words }: { text: string; words: boolean }) {
  const full = /[.!?…]$/.test(text) ? text : `${text}.`;
  const parts = full.split(' ');
  const n = words ? parts.length : full.replace(/ /g, '').length;
  // index of each word's first letter in the whole title
  const firsts = parts.map((_, k) => (words ? k : parts.slice(0, k).reduce((sum, w) => sum + [...w].length, 0)));
  return (
    <p className="film-title" style={{ '--n': n } as CSSProperties}>
      {parts.map((w, k) => (
        <span key={k}>
          <span className="film-word">
            {words ? (
              <span className="film-char" style={{ '--i': firsts[k] } as CSSProperties}>{w}</span>
            ) : (
              [...w].map((ch, j) => <span key={j} className="film-char" style={{ '--i': firsts[k]! + j } as CSSProperties}>{ch}</span>)
            )}
          </span>
          {k < parts.length - 1 ? ' ' : null}
        </span>
      ))}
    </p>
  );
}

function Block({ r, className = '', children }: { r: (el: HTMLElement | null) => void; className?: string; children: ReactNode }) {
  return (
    <div ref={r} aria-hidden className={`film-block absolute inset-0 mx-auto flex max-w-[1440px] flex-col px-6 lg:px-10 ${className}`} style={{ visibility: 'hidden' }}>
      <div>{children}</div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="shrink-0">
      <p className="film-readout">{value}</p>
      <p className="film-spec__l">{label}</p>
    </div>
  );
}

/** Where a figure comes from: a quiet dot and a word, not a badge. */
function Note({ children, tone = 'demo' }: { children: ReactNode; tone?: 'demo' | 'estimate' }) {
  const dot = tone === 'demo' ? 'bg-amber' : 'bg-electric';
  return (
    <span className="ms-2 inline-flex items-center gap-1.5 align-middle text-[11px] font-normal text-titanium">
      <span className={`inline-block h-1 w-1 rounded-full ${dot}`} />
      {children}
    </span>
  );
}

/** Fades a layer with a value of the film state. */
function Fader({ subscribe, k, children }: { subscribe: Subscribe; k: 'map'; children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      subscribe((_p, s) => {
        const v = s[k];
        if (!el.current) return;
        el.current.style.opacity = v.toFixed(3);
        el.current.style.visibility = v < 0.005 ? 'hidden' : 'visible';
        el.current.style.pointerEvents = v > 0.6 ? 'auto' : 'none';
      }),
    [subscribe, k],
  );
  return <div ref={el} className="absolute inset-0" style={{ visibility: 'hidden', opacity: 0 }}>{children}</div>;
}

/** The rail on the side: ten ticks and the scene number, so you know where you are in the film. */
function Progress({ subscribe }: { subscribe: Subscribe }) {
  const ticks = useRef<(HTMLSpanElement | null)[]>([]);
  const fillEl = useRef<HTMLSpanElement>(null);
  const num = useRef<HTMLSpanElement>(null);
  const root = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      subscribe((p, s) => {
        const i = sceneAt(p).index;
        // the route panel takes the end side during the map scene
        if (root.current) root.current.style.opacity = (1 - Math.min(1, s.map * 1.5)).toFixed(3);
        ticks.current.forEach((t, k) => t && t.classList.toggle('is-on', k <= i));
        if (fillEl.current) fillEl.current.style.transform = `scaleY(${p.toFixed(4)})`;
        const n = String(i + 1).padStart(2, '0');
        if (num.current && num.current.textContent !== n) num.current.textContent = n;
      }),
    [subscribe],
  );
  return (
    <div ref={root} className="pointer-events-none absolute end-4 top-1/2 hidden -translate-y-1/2 flex-col items-center gap-3 lg:flex lg:end-8" aria-hidden>
      <span className="absolute start-[3px] top-0 h-[calc(100%-2.2rem)] w-px bg-titanium/15"><span ref={fillEl} className="block h-full w-full origin-top bg-electric" style={{ transform: 'scaleY(0)' }} /></span>
      {SCENES.map((s, k) => <span key={s.id} ref={(el) => { ticks.current[k] = el; }} className="film-tick" />)}
      <span className="film-counter mt-2"><span ref={num}>01</span><span className="text-titanium/50">/10</span></span>
    </div>
  );
}
