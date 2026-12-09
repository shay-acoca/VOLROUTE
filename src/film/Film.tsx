/**
 * VOLTROUTE AI — the scroll film. A sticky full-screen stage: the WebGL film (or pre-rendered
 * stills when WebGL is unavailable or motion is reduced), the map scene, and the text, labels and
 * HUD laid over it. Everything reads the same scroll progress, so scrolling back rewinds it.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useT } from '../lib/i18n';
import { FILM_COPY, fill } from './copy';
import { at, filmState, sceneAt, socCurve, SCENES, TOTAL_WEIGHT, window4, type FilmState, type SceneId } from './timeline';
import { DEMO_CAR, ROUTE, scenario, START_SOC } from './story';
import { RouteMap, type Subscribe } from './RouteMap';
import type { AnchorName, Film as FilmEngine, Quality } from './engine';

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
  const overlay = useRef<{ el: HTMLElement; a: Mark; b: Mark; f?: number; slide?: number }[]>([]);
  const labels = useRef<{ el: HTMLElement; name: AnchorName; a: Mark; b: Mark }[]>([]);
  const hud = useRef<Record<string, HTMLElement | null>>({});
  const posters = useRef<(HTMLImageElement | null)[]>([]);
  useEffect(() => {
    let raf = 0;
    let lastP = -1;
    let anchors: ((n: AnchorName) => { x: number; y: number; visible: boolean }) | undefined;
    engine.current?.onFrame((_s, anchor) => (anchors = anchor));
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const el = section.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const travel = r.height - innerHeight;
      const p = travel > 0 ? Math.min(1, Math.max(0, -r.top / travel)) : 0;
      if (r.bottom < -50 || r.top > innerHeight + 50) return;
      engine.current?.setProgress(p);
      if (engine.current && !anchors) engine.current.onFrame((_s, anchor) => (anchors = anchor));
      const s = filmState(p, socAt);
      if (!mapOn.current && p > at('motion', 0.4)) {
        mapOn.current = true;
        setMapActive(true);
      }
      for (const cb of listeners.current) cb(p, s);
      if (Math.abs(p - lastP) > 1e-5 || anchors) {
        for (const o of overlay.current) {
          const v = fade(p, o.a, o.b, o.f);
          o.el.style.opacity = v.toFixed(3);
          o.el.style.visibility = v < 0.005 ? 'hidden' : 'visible';
          if (o.slide) o.el.style.transform = `translate3d(0, ${((1 - v) * o.slide).toFixed(1)}px, 0)`;
        }
        for (const l of labels.current) {
          const v = fade(p, l.a, l.b, 0.04);
          const pos = anchors?.(l.name);
          const show = v > 0.005 && !!pos?.visible;
          l.el.style.visibility = show ? 'visible' : 'hidden';
          if (show && pos) {
            l.el.classList.toggle('is-left', pos.x > innerWidth * 0.62);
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
      const z = Math.round(Math.max(0, Math.min(1, (2.65 - s.scanZ) / 4.85)) * 4340);
      set('scan', `${String(z).padStart(4, '0')} mm`);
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
  }, [ready, mode, socAt, story, lang]);

  // registration helpers
  const ov = (a: Mark, b: Mark, slide = 18, f?: number) => (el: HTMLElement | null) => {
    if (!el) return;
    overlay.current = overlay.current.filter((o) => o.el.isConnected && o.el !== el);
    overlay.current.push({ el, a, b, slide, f });
  };
  const lb = (name: AnchorName, a: Mark, b: Mark) => (el: HTMLElement | null) => {
    if (!el) return;
    labels.current = labels.current.filter((o) => o.el.isConnected && o.el !== el);
    labels.current.push({ el, name, a, b });
  };
  const hk = (k: string) => (el: HTMLElement | null) => {
    hud.current[k] = el;
  };

  const toggleLite = () => {
    const next = !lite;
    try {
      localStorage.setItem('voltroute:lite', next ? '1' : '0');
    } catch {
      /* ignore */
    }
    setQuality(next ? 'low' : initialQuality() === 'low' ? 'medium' : initialQuality());
  };

  const skip = () => {
    const el = document.getElementById('after-film');
    el?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
  };

  const nf = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : lang);
  const labelsAt: [AnchorName, string, Mark, Mark][] = [
    ['frontMotor', c.labels.frontMotor!, ['xray', 0.22], ['xray', 0.98]],
    ['pack', c.labels.pack!, ['xray', 0.34], ['xray', 0.98]],
    ['cabin', c.labels.cabin!, ['xray', 0.42], ['xray', 0.98]],
    ['rearMotor', c.labels.rearMotor!, ['xray', 0.6], ['xray', 0.98]],
    ['roof', c.labels.roof!, ['explode', 0.45], ['explode', 0.98]],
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

  return (
    <section ref={section} id="film" aria-label="VOLTROUTE AI, the film" className="relative" style={{ height: `${TOTAL_WEIGHT * 82 + 100}svh` }}>
      <div className="sr-only">
        <h1>VOLTROUTE AI: {c.s1.title}</h1>
        <p>{c.s1.text}</p>
        <h2>{c.s2.title}</h2>
        <p>{c.s2.text} {c.s2.specs.join(', ')} ({c.demo}).</p>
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
            <div className="relative mt-auto mb-24 text-center lg:mb-10">
              <p className="film-mono text-[11px] tracking-[0.3em] text-titanium">{c.loading}</p>
              <span className="mx-auto mt-3 block h-px w-48 overflow-hidden bg-titanium/20"><span className="block h-full origin-left bg-electric transition-transform" style={{ transform: `scaleX(${loaded})` }} /></span>
            </div>
          </div>
        )}

        {/* map scene */}
        <Fader subscribe={subscribe} k="map">
          <RouteMap subscribe={subscribe} active={mapActive} />
        </Fader>

        {/* labels */}
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {labelsAt.map(([name, text, a, b]) => (
            <div key={name} ref={lb(name, a, b)} className="film-label" style={{ visibility: 'hidden' }}>
              <span className="film-label__dot" />
              <span className="film-label__text">{text}</span>
            </div>
          ))}
        </div>

        {/* scene text */}
        <div className="pointer-events-none absolute inset-0 text-ice">
          {/* 01 */}
          <Block r={ov(['intro', 0.1], ['intro', 0.78], 14, 0.1)} className="justify-end pb-28 lg:pb-16">
            <p className="film-eyebrow">{c.s1.eyebrow}</p>
            <p className="film-title mt-4">{c.s1.title}</p>
            <p className="mt-5 max-w-md text-sm text-titanium sm:text-base">{c.s1.text}</p>
          </Block>
          <div ref={ov(['intro', 0.72], ['design', 0.14], 10)} className="absolute inset-x-0 top-[18%] text-center">
            <p className="film-logo">VOLTROUTE<span className="text-electric"> AI</span></p>
          </div>
          <div ref={ov(['intro', 0], ['intro', 0.3], 0)} className="absolute bottom-24 end-6 flex flex-col items-center gap-2 lg:bottom-10 lg:end-10">
            <span className="film-mono text-[10px] tracking-[0.3em] text-titanium">{c.scroll}</span>
            <span className="film-scrollcue" />
          </div>
          {/* 02 */}
          <Block r={ov(['design', 0.06], ['design', 0.58])} className="justify-start pt-28">
            <p className="film-eyebrow">{c.s2.eyebrow}</p>
            <p className="film-title mt-4">{c.s2.title}</p>
            <p className="mt-4 max-w-sm text-sm text-titanium">{c.s2.text}</p>
          </Block>
          <div ref={ov(['design', 0.18], ['design', 0.92])} className="absolute inset-x-0 bottom-24 mx-auto flex max-w-[1440px] flex-wrap gap-x-8 gap-y-3 px-6 lg:bottom-12 lg:px-10">
            {c.s2.specs.map((s, i) => (
              <span key={s} className="film-spec">{s}{i === 0 && <Tag>{c.demo}</Tag>}</span>
            ))}
          </div>
          {/* 03 */}
          <Block r={ov(['xray', 0.02], ['xray', 0.42])} className="justify-start pt-28">
            <p className="film-eyebrow">{c.s3.eyebrow}</p>
            <p className="film-title mt-4">{c.s3.title}</p>
            <p className="mt-4 max-w-sm text-sm text-titanium">{c.s3.text}</p>
          </Block>
          <div ref={ov(['xray', 0.06], ['xray', 0.8], 0)} className="absolute bottom-24 end-6 lg:bottom-10 lg:end-10">
            <p className="film-mono text-[11px] tracking-[0.25em] text-titanium">{c.s3.scan} · <span ref={hk('scan')} className="text-ice">0000 mm</span></p>
          </div>
          {/* 04 */}
          <Block r={ov(['explode', 0.04], ['explode', 0.45])} className="justify-start pt-28">
            <p className="film-eyebrow">{c.s4.eyebrow}</p>
            <p className="film-title mt-4">{c.s4.title}</p>
            <p className="mt-4 max-w-sm text-sm text-titanium">{c.s4.text}</p>
          </Block>
          {/* 05 */}
          <Block r={ov(['battery', 0.04], ['battery', 0.3])} className="justify-start pt-28">
            <p className="film-eyebrow">{c.s5.eyebrow}</p>
            <p className="film-title mt-4">{c.s5.title}</p>
          </Block>
          <div className="absolute inset-x-0 bottom-24 mx-auto grid max-w-[1440px] gap-4 px-6 sm:grid-cols-2 lg:bottom-12 lg:grid-cols-4 lg:px-10">
            {c.s5.steps.map(([h, t], i) => (
              <div key={h} ref={small ? ov(['battery', 0.28 + i * 0.17], ['battery', 0.28 + (i + 1) * 0.17 + (i === 3 ? 0.04 : 0)]) : ov(['battery', 0.3 + i * 0.12], ['battery', 0.99])} className="film-step max-sm:absolute max-sm:inset-x-6 max-sm:bottom-0">
                <p className="film-mono text-[10px] tracking-[0.25em] text-electric">0{i + 1} · {h}</p>
                <p className="mt-2 text-sm leading-relaxed text-ice/90">{t}</p>
              </div>
            ))}
          </div>
          <div ref={ov(['battery', 0.3], ['battery', 0.99], 0)} className="absolute end-6 top-24 lg:end-10">
            <p className="film-mono text-right text-[10px] leading-5 tracking-[0.2em] text-titanium">
              {nf.format(DEMO_CAR.cells)} × 4680 · {DEMO_CAR.layout}<br />{DEMO_CAR.nominalV} V · {DEMO_CAR.grossKwh} kWh<br /><Tag>{c.demo}</Tag>
            </p>
          </div>
          {/* 06 */}
          <Block r={ov(['reassembly', 0.1], ['reassembly', 0.95])} className="justify-end pb-28 lg:pb-16">
            <p className="film-eyebrow">{c.s6.eyebrow}</p>
            <p className="film-title mt-4">{c.s6.title}</p>
            <p className="mt-4 max-w-sm text-sm text-titanium">{c.s6.text}</p>
          </Block>
          {/* 07 */}
          <Block r={ov(['motion', 0.08], ['motion', 0.46])} className="justify-start pt-28">
            <p className="film-eyebrow">{c.s7.eyebrow}</p>
            <p className="film-title mt-4">{c.s7.title}</p>
            <p className="mt-4 max-w-sm text-sm text-titanium">{c.s7.text}</p>
          </Block>
          <div ref={ov(['motion', 0.2], ['routing', 0.2], 12)} className="absolute inset-x-0 bottom-24 mx-auto flex max-w-[1440px] items-end justify-between gap-6 px-6 lg:bottom-10 lg:px-10">
            <div>
              <p className="film-num"><span ref={hk('speed')}>000</span></p>
              <p className="film-mono text-[10px] tracking-[0.3em] text-titanium">{c.s7.speed}</p>
            </div>
            <div className="hidden gap-8 sm:flex">
              <Stat label={c.s7.range} value={<span ref={hk('range')}>—</span>} />
              <Stat label={c.s7.cons} value={<span ref={hk('cons')}>—</span>} />
            </div>
            <div className="w-40 sm:w-56">
              <div className="flex items-baseline justify-between"><span className="film-mono text-[10px] tracking-[0.3em] text-titanium">{c.s7.battery}</span><span className="text-xl font-light"><span ref={hk('soc')}>—</span> %</span></div>
              <div className="mt-2 h-[3px] w-full overflow-hidden rounded bg-titanium/20"><div ref={hk('bar')} className="h-full origin-left bg-electric" /></div>
              <p className="mt-2 text-end"><Tag>{c.demo}</Tag></p>
            </div>
          </div>
          {/* 08 */}
          <Block r={ov(['routing', 0.2], ['routing', 0.5])} className="justify-start pt-28">
            <p className="film-eyebrow">{c.s8.eyebrow}</p>
            <p className="film-title mt-4">{c.s8.title}</p>
          </Block>
          <div ref={ov(['routing', 0.36], ['routing', 0.98])} className="pointer-events-auto absolute bottom-24 end-4 w-[min(92vw,380px)] lg:bottom-10 lg:end-10">
            <div className="film-glass p-5">
              <p className="film-mono flex items-center gap-2 text-[11px] tracking-[0.2em] text-amber"><span className="inline-block h-1.5 w-1.5 rounded-full bg-amber" />{fill(c.s8.alert, { soc: story.alertSoc })}</p>
              <p className="mt-3 text-sm leading-relaxed text-ice/90">{fill(c.s8.why, { km: nf.format(Math.round(story.toStation + story.legB)), direct: story.directSoc })}</p>
              <div className="mt-4 border-t border-titanium/10 pt-4">
                <p className="film-mono text-[10px] tracking-[0.25em] text-electric">{c.s8.pick}</p>
                <p className="mt-1 text-lg font-medium">{ROUTE.station.name} · Karmiel</p>
                <p className="text-sm text-titanium">{ROUTE.station.sockets} <Tag tone="osm">{c.osm}</Tag></p>
                <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
                  <div><dt className="film-mono text-[10px] tracking-[0.2em] text-titanium">km</dt><dd>{nf.format(story.toStation)}</dd></div>
                  <div><dt className="film-mono text-[10px] tracking-[0.2em] text-titanium">{c.s8.arrive}</dt><dd>{story.arrivalSoc} %</dd></div>
                  <div><dt className="film-mono text-[10px] tracking-[0.2em] text-titanium">{c.s8.charge}</dt><dd>≈ {story.charge.minutes} min</dd></div>
                </dl>
                <p className="mt-3 text-[11px] text-titanium"><Tag tone="estimate">{c.estimate}</Tag> <Tag>{c.demo}</Tag> · OSRM</p>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {c.s8.features.map((f) => <span key={f} className="rounded-full border border-titanium/15 px-2.5 py-1 text-[11px] text-titanium">{f}</span>)}
              </div>
              <Link to={`/map?soc=${story.alertSoc}`} className="mt-4 inline-flex text-xs text-electric underline-offset-4 hover:underline">{c.s8.open} →</Link>
            </div>
          </div>
          {/* 09 */}
          <Block r={ov(['powerup', 0.2], ['powerup', 0.5])} className="justify-start pt-28">
            <p className="film-eyebrow">{c.s9.eyebrow}</p>
            <p className="film-title mt-4">{c.s9.title}</p>
            <p className="mt-4 max-w-sm text-sm text-titanium">{c.s9.text}</p>
          </Block>
          <div ref={ov(['powerup', 0.55], ['never', 0.1], 12)} className="absolute inset-x-0 bottom-24 mx-auto flex max-w-[1440px] items-end justify-between gap-6 px-6 lg:bottom-10 lg:px-10">
            <div>
              <p className="film-num text-energy"><span ref={hk('soc2')}>—</span><span className="text-[0.4em]"> %</span></p>
              <div className="mt-2 h-[3px] w-48 overflow-hidden rounded bg-titanium/20"><div ref={hk('bar2')} className="h-full origin-left bg-energy" /></div>
            </div>
            <div className="flex gap-8">
              <Stat label="DC" value={<span ref={hk('kw')}>—</span>} />
              <Stat label={c.s9.added} value={<span ref={hk('added')}>0</span>} />
              <Stat label={c.s9.left} value={<span ref={hk('left')}>—</span>} />
            </div>
            <p className="hidden sm:block"><Tag tone="estimate">{c.estimate}</Tag> <Tag>{c.demo}</Tag></p>
          </div>
          {/* 10 */}
          <Block r={ov(['never', 0.05], ['never', 0.55])} className="justify-end pb-28 lg:pb-16">
            <p className="film-eyebrow">{c.s10.eyebrow}</p>
            <p className="film-title mt-4">{c.s10.title}</p>
          </Block>
          <div ref={ov(['never', 0.5], ['never', 1], 24, 0.001)} className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <p className="film-logo">VOLTROUTE<span className="text-electric"> AI</span></p>
            <p className="mt-5 max-w-lg text-base text-titanium">{c.s10.text}</p>
            <div className="mt-8 grid w-full max-w-3xl gap-3 sm:grid-cols-3">
              {c.s10.cards.map(([h, t], i) => (
                <div key={h} className="film-glass film-float p-4 text-start" style={{ '--d': `${i * 0.6}s` } as CSSProperties}>
                  <p className="film-mono text-[10px] tracking-[0.25em] text-electric">0{i + 1}</p>
                  <p className="mt-2 font-medium">{h}</p>
                  <p className="text-sm text-titanium">{t}</p>
                </div>
              ))}
            </div>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Link to="/dashboard" className="btn btn-primary film-cta" data-testid="cta-explore">{c.s10.cta}</Link>
              <Link to="/map" className="btn btn-ghost bg-obsidian/40 backdrop-blur" data-testid="cta-stations">{c.s10.map}</Link>
            </div>
          </div>
        </div>

        {/* controls */}
        <div className="pointer-events-auto absolute end-4 top-20 flex items-center gap-2 lg:end-10">
          {use3d && <button type="button" onClick={toggleLite} aria-pressed={lite} className={`film-chip ${lite ? 'film-chip--on' : ''}`} data-testid="lite-toggle">{c.lite}</button>}
          <button type="button" onClick={skip} className="film-chip" data-testid="skip-film">{c.skip}</button>
        </div>
        <Progress subscribe={subscribe} />
        <p className="pointer-events-auto absolute bottom-[4.6rem] start-3 max-w-[60%] text-[9px] leading-tight text-titanium/60 lg:bottom-2" data-testid="film-attribution">
          VOLTROUTE GT concept, demo data · Car model “Car Concept” by Eric Chadwick (DGG), <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="underline">CC BY 4.0</a>, modified · <Link to="/credits" className="underline">Credits</Link>
        </p>
        {failed && mode === '3d' && <p className="absolute bottom-2 start-3 text-[10px] text-titanium/70">3D unavailable here: showing stills.</p>}
      </div>
    </section>
  );
}

function Block({ r, className = '', children }: { r: (el: HTMLElement | null) => void; className?: string; children: ReactNode }) {
  return (
    <div ref={r} aria-hidden className={`absolute inset-0 mx-auto flex max-w-[1440px] flex-col px-6 lg:px-10 ${className}`} style={{ visibility: 'hidden' }}>
      <div>{children}</div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <p className="text-xl font-light sm:text-2xl">{value}</p>
      <p className="film-mono text-[10px] tracking-[0.25em] text-titanium">{label}</p>
    </div>
  );
}

function Tag({ children, tone = 'demo' }: { children: ReactNode; tone?: 'demo' | 'estimate' | 'osm' }) {
  const cls = { demo: 'border-amber/40 text-amber', estimate: 'border-electric/40 text-electric', osm: 'border-energy/40 text-energy' }[tone];
  return <span className={`ms-2 inline-flex rounded-full border px-2 py-[1px] align-middle text-[10px] tracking-wide ${cls}`}>{children}</span>;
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

/** Ten ticks along the edge: where you are in the film. */
function Progress({ subscribe }: { subscribe: Subscribe }) {
  const ticks = useRef<(HTMLSpanElement | null)[]>([]);
  const fillEl = useRef<HTMLSpanElement>(null);
  useEffect(
    () =>
      subscribe((p) => {
        const i = sceneAt(p).index;
        ticks.current.forEach((t, k) => t && t.classList.toggle('is-on', k <= i));
        if (fillEl.current) fillEl.current.style.transform = `scaleY(${p.toFixed(4)})`;
      }),
    [subscribe],
  );
  return (
    <div className="pointer-events-none absolute start-4 top-1/2 hidden -translate-y-1/2 flex-col gap-3 lg:flex lg:start-8" aria-hidden>
      <span className="absolute start-[3px] top-0 h-full w-px bg-titanium/15"><span ref={fillEl} className="block h-full w-full origin-top bg-electric" style={{ transform: 'scaleY(0)' }} /></span>
      {SCENES.map((s, k) => <span key={s.id} ref={(el) => { ticks.current[k] = el; }} className="film-tick" data-n={String(k + 1).padStart(2, '0')} />)}
    </div>
  );
}

