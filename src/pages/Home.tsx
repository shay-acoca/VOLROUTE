import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useT } from '../lib/i18n';
import { HOUSING_PHOTOS, PHOTOS, type Photo } from '../data/media';
import { rangeKm } from '../lib/core';
import { wltpKwh100 } from '../data/vehicles';
import { BatteryGauge, DataTag, PhotoFrame, VehicleSelect, setSoc, useVehicle } from '../components/ui';
import { EvSchematic } from '../components/EvSchematic';
import { startDemo } from '../components/DemoTour';
import { Ev3D, reducedMotion, webglAvailable } from '../components/Ev3D';
import type { Stage } from '../three/stage';
import { sample, sectionProgress, TOUR } from '../three/path';

/** Film slot: when public/video/intro.mp4 is delivered, it plays behind the hero (see README, "Film"). */
const INTRO = '/video/intro.mp4';

const VIEWS: { photo: Photo; eyebrow: string; title: string; text: string }[] = [
  { photo: PHOTOS.myFront, eyebrow: '01 · Front', title: 'A face shaped by air.', text: 'No grille to feed: the nose is closed and smooth, the headlights stretched thin. Less drag, more range.' },
  { photo: PHOTOS.mySide, eyebrow: '02 · Profile', title: 'One continuous line.', text: 'A long wheelbase hides the battery between the axles; aero wheels and a fast roofline do the rest.' },
  { photo: PHOTOS.myRear, eyebrow: '03 · Rear', title: 'Quiet power.', text: 'The rear motor sits low between the wheels. No exhaust, no gearbox to shift, full torque from zero.' },
  { photo: PHOTOS.myInterior, eyebrow: '04 · Cabin', title: 'Space where the engine used to be.', text: 'A flat floor over the battery and one central screen for driving, energy and navigation.' },
  { photo: PHOTOS.myDash, eyebrow: '05 · Cockpit', title: 'Every kilowatt, in view.', text: 'Charge level, range, consumption and the next charging stop, without leaving the road.' },
  { photo: PHOTOS.myPort, eyebrow: '06 · Charge port', title: 'Type 2 and CCS2, one port.', text: 'AC at home through Type 2, DC fast charging through CCS2 — the standards used across Israel.' },
];

export function Home() {
  const { t } = useT();
  const [film, setFilm] = useState(false);
  const [intro, setIntro] = useState(() => {
    try {
      return !sessionStorage.getItem('voltroute:intro') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    fetch(INTRO, { method: 'HEAD' }).then((r) => setFilm(r.ok && (r.headers.get('content-type') ?? '').startsWith('video')), () => setFilm(false));
  }, []);
  useEffect(() => {
    if (!intro) return;
    try { sessionStorage.setItem('voltroute:intro', '1'); } catch { /* ignore */ }
    const id = setTimeout(() => setIntro(false), 1400);
    return () => clearTimeout(id);
  }, [intro]);

  return (
    <>
      {intro && (
        <button className="fixed inset-0 z-50 flex cursor-default flex-col items-center justify-center bg-obsidian" onClick={() => setIntro(false)} aria-label="Skip intro" data-testid="intro">
          <span className="text-sm font-semibold tracking-[0.5em] text-ice">VOLTROUTE<span className="text-electric"> AI</span></span>
          <span className="mt-5 h-px w-48 overflow-hidden bg-titanium/20"><span className="block h-full w-full origin-left animate-[load_1.2s_ease-out_forwards] bg-electric" /></span>
        </button>
      )}

      <section className="relative isolate overflow-hidden" aria-label="VOLTROUTE AI">
        <img src={PHOTOS.hero.src} alt={PHOTOS.hero.alt} className="absolute inset-0 -z-20 h-full w-full object-cover" fetchPriority="high" referrerPolicy="no-referrer" />
        {film && <video className="absolute inset-0 -z-10 h-full w-full object-cover" src={INTRO} autoPlay muted playsInline loop aria-hidden />}
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_45%,rgba(8,10,12,0.15),rgba(8,10,12,0.92)_70%)]" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-gradient-to-t from-obsidian to-transparent" />
        <div className="mx-auto flex min-h-[calc(100svh-4rem)] max-w-[1440px] flex-col items-center justify-end px-4 pb-16 text-center sm:px-6">
          <p className="eyebrow">{t('heroTitle')}</p>
          <h1 className="mt-4 text-5xl font-semibold tracking-[0.12em] sm:text-7xl lg:text-8xl"><span className="metal">VOLTROUTE AI</span></h1>
          <p className="mt-5 max-w-2xl text-lg text-titanium">{t('slogan')}</p>
          <p className="mt-2 max-w-xl text-sm text-titanium/80">Chargers your car can really use, trips planned across Israel, and the time and cost before you leave.</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link to="/map" className="btn btn-primary" data-testid="cta-stations">{t('findMyCharger')}</Link>
            <Link to="/vehicles" className="btn btn-ghost bg-obsidian/40 backdrop-blur">{t('exploreEV')}</Link>
            <Link to="/route" className="btn btn-ghost bg-obsidian/40 backdrop-blur" data-testid="cta-route">{t('route')}</Link>
          </div>
          <button onClick={startDemo} className="mt-5 text-xs text-titanium underline-offset-4 hover:text-ice hover:underline">{t('demoTour')} · 8 steps →</button>
          <p className="mt-8 text-[10px] text-titanium/70">Photo: {PHOTOS.hero.credit} · {PHOTOS.hero.licence}</p>
        </div>
      </section>

      <QuickStart />
      <Services />
      <CarStage paused={intro} />

      <section aria-label="Beneath the surface" className="mx-auto max-w-[1440px] px-4 py-24 sm:px-6">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <p className="eyebrow">07 · Beneath the surface</p>
            <h2 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">Motor, battery, chassis.</h2>
            <p className="mt-4 max-w-lg text-titanium">The parts you never see are where an electric car is decided: the pack under the floor, the motors at the axles, the coolant loops between them. Explore them chapter by chapter.</p>
            <Link to="/anatomy" className="btn btn-primary mt-8">{t('anatomy')} →</Link>
          </div>
          <div className="panel p-4"><EvSchematic soc={72} flow="drive" /></div>
        </div>
      </section>

      <section aria-label="Get started" className="mx-auto max-w-[1440px] px-4 pb-24 sm:px-6">
        <div className="panel grid gap-6 p-8 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('heroTitle')}</h2>
            <p className="mt-3 text-titanium">The map opens straight away: no film to sit through, no account. Your car and your data stay in this browser.</p>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link to="/map" className="btn btn-primary">{t('findMyCharger')}</Link>
            <Link to="/route" className="btn btn-ghost">{t('route')}</Link>
            <Link to="/ai" className="btn btn-ghost">{t('ask')}</Link>
          </div>
        </div>
      </section>
    </>
  );
}

const STEPS: { eyebrow: string; title: string; text: string }[] = [
  { eyebrow: '01 · Front', title: 'A face shaped by air.', text: 'No grille to feed: the nose is closed and smooth, the lights stretched into one thin line. Less drag, more range.' },
  { eyebrow: '02 · Profile', title: 'One continuous line.', text: 'A long wheelbase leaves room for the battery between the axles; a fast roofline and covered wheels do the rest.' },
  { eyebrow: '03 · Rear', title: 'Quiet power.', text: 'No exhaust and no gearbox to shift: the rear motor sits low between the wheels, with full torque from zero.' },
  { eyebrow: '04 · Charge port', title: 'Type 2 and CCS2, one port.', text: 'AC at home through Type 2, DC fast charging through CCS2, the standards used across Israel. Energy goes straight to the pack.' },
  { eyebrow: '05 · Battery', title: 'The floor is the battery.', text: 'Modules lie flat between the axles: a low centre of gravity and a flat cabin floor. The lit cells show a 72% charge.' },
  { eyebrow: '06 · Motors', title: 'Energy to the wheels.', text: 'Current flows from the pack to a motor on each axle. Lift off, and the same motors send energy back.' },
];

/** Scroll-driven 3D tour of an original model; falls back to the photographs when WebGL is not available. */
function CarStage({ paused }: { paused: boolean }) {
  const [gl, setGl] = useState(() => webglAvailable());
  return gl ? <Tour3D paused={paused} onFail={() => setGl(false)} /> : <Showcase />;
}

/** The 3D stage starts once the short intro has gone, so the intro stays smooth. */
function Tour3D({ paused, onFail }: { paused: boolean; onFail: () => void }) {
  const sec = useRef<HTMLElement>(null);
  const stage = useRef<Stage | null>(null);
  const [step, setStep] = useState(0);
  const update = useRef(() => {});
  useEffect(() => {
    const snap = reducedMotion();
    let raf = 0;
    const run = () => {
      const el = sec.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const top = 64;
      const f = sample(TOUR, sectionProgress(r.top - top, r.height, window.innerHeight - top), snap);
      stage.current?.setFrame(f);
      setStep(f.step);
    };
    update.current = run;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(run);
    };
    run();
    addEventListener('scroll', on, { passive: true });
    addEventListener('resize', on);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('scroll', on);
      removeEventListener('resize', on);
    };
  }, []);
  const cur = STEPS[step]!;
  return (
    <section ref={sec} aria-label="The car in 3D, view by view" className="relative" style={{ height: `${STEPS.length * 75}svh` }}>
      <div className="sticky top-16 h-[calc(100svh-4rem)] overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_60%,rgba(57,132,255,0.16),transparent_60%)]" />
        {!paused && <Ev3D
          label="Original 3D model of a generic electric crossover, turning as you scroll"
          onReady={(s) => {
            stage.current = s;
            update.current();
          }}
          onFail={onFail}
        />}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto max-w-[1440px] px-4 pb-8 sm:px-6 sm:pb-12">
          <div key={step} className="max-w-md animate-[fadeUp_.5s_ease-out]" aria-live="polite">
            <p className="eyebrow">{cur.eyebrow}</p>
            <p className="mt-2 text-2xl font-semibold sm:text-4xl">{cur.title}</p>
            <p className="mt-3 text-sm text-titanium sm:text-base">{cur.text}</p>
          </div>
        </div>
        <div className="absolute end-4 top-4 flex gap-1 sm:end-6" aria-hidden>{STEPS.map((_, k) => <span key={k} className={`h-1 w-5 rounded-full ${k === step ? 'bg-electric' : 'bg-titanium/30'}`} />)}</div>
        <p className="absolute bottom-2 end-3 text-[10px] text-titanium/70">Original 3D model, not a specific car</p>
      </div>
    </section>
  );
}

/** Fallback without WebGL: each scroll step brings a new real photograph (cross-fade, no fake camera move). */
function Showcase() {
  const [i, setI] = useState(0);
  const steps = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setI(Number((e.target as HTMLElement).dataset.i))), { rootMargin: '-45% 0px -45% 0px' });
    steps.current.forEach((s) => s && io.observe(s));
    return () => io.disconnect();
  }, []);
  const cur = VIEWS[i]!;
  return (
    <section aria-label="The car, view by view" className="relative mx-auto max-w-[1440px] px-4 sm:px-6">
      <div className="sticky top-16 z-0 flex h-[calc(100svh-4rem)] items-center">
        <div className="relative mx-auto aspect-[16/10] w-full max-w-5xl overflow-hidden rounded-[1.5rem] bg-carbon shadow-[0_40px_120px_-40px_rgba(57,132,255,0.35)]">
          {VIEWS.map((v, k) => (
            <img key={v.photo.src} src={v.photo.src} alt={k === i ? v.photo.alt : ''} aria-hidden={k !== i} loading={k < 2 ? 'eager' : 'lazy'} referrerPolicy="no-referrer" className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${k === i ? 'opacity-100' : 'opacity-0'}`} />
          ))}
          <div className="absolute inset-0 bg-gradient-to-t from-obsidian/80 via-transparent to-obsidian/30" />
          <div className="absolute bottom-5 start-5 max-w-md sm:bottom-8 sm:start-8">
            <p className="eyebrow">{cur.eyebrow}</p>
            <p className="mt-2 text-2xl font-semibold sm:text-4xl">{cur.title}</p>
          </div>
          <p className="absolute bottom-2 end-3 text-[10px] text-titanium/80">Photo: {cur.photo.credit} · {cur.photo.licence}</p>
          <div className="absolute end-4 top-4 flex gap-1" aria-hidden>{VIEWS.map((_, k) => <span key={k} className={`h-1 w-5 rounded-full ${k === i ? 'bg-electric' : 'bg-titanium/30'}`} />)}</div>
        </div>
      </div>
      <div className="relative z-10 -mt-[calc(100svh-4rem)]">
        {VIEWS.map((v, k) => (
          <div key={v.eyebrow} ref={(el) => { steps.current[k] = el; }} data-i={k} className="flex h-[85svh] items-end justify-end pb-24">
            <p className="panel max-w-xs p-4 text-sm text-titanium backdrop-blur">{v.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** The bridge from the presentation to the app: your car, its battery and the range it gives, then where to go next. */
function QuickStart() {
  const { vehicle, soc, carUid } = useVehicle();
  const [level, setLevel] = useState(soc);
  useEffect(() => setLevel(soc), [soc]);
  const range = vehicle ? rangeKm(vehicle, level) : undefined;
  return (
    <section aria-label="Your car, right now" data-testid="quick-start" className="relative z-10 mx-auto -mt-8 max-w-[1440px] px-4 sm:px-6">
      <div className="panel panel-lift grid gap-8 p-6 sm:p-8 lg:grid-cols-[auto_1fr_auto] lg:items-center lg:gap-12">
        <div className="mx-auto">
          <BatteryGauge soc={level}>
            <p className="mt-1 text-sm text-titanium" data-testid="range-estimate">{range !== undefined ? `≈ ${range} km` : '— km'}</p>
          </BatteryGauge>
        </div>
        <div className="min-w-0 space-y-4">
          <div>
            <p className="eyebrow">Your car, right now</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{vehicle ? `${vehicle.brand} ${vehicle.model}` : 'Choose your car to start'}</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <VehicleSelect />
            <label className="block">
              <span className="label">Battery now: {level}%</span>
              <input type="range" min={1} max={100} value={level} onChange={(e) => { const n = Number(e.target.value); setLevel(n); setSoc(carUid, n); }} className="mt-3 w-full accent-electric" aria-label="Battery level" data-testid="soc-slider" />
            </label>
          </div>
          {vehicle && (
            <p className="text-sm text-titanium">
              {vehicle.batteryKwh} kWh usable · {wltpKwh100(vehicle)} kWh/100 km · DC up to {vehicle.dcKw} kW, 10→80 % in {vehicle.dc1080Min} min
            </p>
          )}
          <p className="flex flex-wrap items-center gap-2 text-xs text-titanium">
            <DataTag kind="input" /> battery level <DataTag kind="catalogue" /> car figures <DataTag kind="estimate" /> range from WLTP
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
          <Link to="/route" className="btn btn-primary">Plan a route</Link>
          <Link to={`/map?soc=${level}`} className="btn btn-ghost" data-testid="cta-in-reach">Chargers in reach</Link>
          <Link to="/dashboard" className="btn btn-ghost">My dashboard</Link>
        </div>
      </div>
    </section>
  );
}

const SERVICES: { to: string; eyebrow: string; title: string; text: string; photo?: Photo }[] = [
  { to: '/map', eyebrow: 'Charge', title: 'Charging map', text: 'Stations mapped on OpenStreetMap, ranked for your car: reach, power, time and cost to 80 %.', photo: PHOTOS.charging },
  { to: '/route', eyebrow: 'Drive', title: 'Route planner', text: 'Road route, consumption with speed, heat and climbs, and charging stops only when you need them.', photo: PHOTOS.israelRoad },
  { to: '/home-charging', eyebrow: 'Home', title: 'Home charging', text: 'Nine parking situations, the charger power that fits, and a preview on your own photo.', photo: HOUSING_PHOTOS.garage },
  { to: '/battery', eyebrow: 'Care', title: 'Battery & care', text: 'LFP or NMC guidance, a charging log and maintenance reminders, without high-voltage instructions.' },
];

function Services() {
  return (
    <section aria-label="What VOLTROUTE AI does" className="mx-auto max-w-[1440px] px-4 pb-8 pt-20 sm:px-6 lg:pt-28">
      <p className="eyebrow">What it does</p>
      <h2 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight sm:text-5xl">One app for the questions an electric car raises.</h2>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {SERVICES.map((s) => (
          <Link key={s.to} to={s.to} className="group panel overflow-hidden transition duration-300 hover:-translate-y-0.5 hover:border-titanium/25">
            <div className="relative aspect-[4/3] overflow-hidden bg-obsidian">
              {s.photo ? <PhotoFrame photo={s.photo} className="h-full transition duration-700 group-hover:scale-[1.04]" /> : <div className="grid h-full place-items-center p-4"><EvSchematic soc={72} flow="charge" /></div>}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-carbon via-transparent to-transparent" />
            </div>
            <div className="p-5">
              <p className="label">{s.eyebrow}</p>
              <p className="mt-1 text-lg font-semibold">{s.title} <span className="text-electric transition group-hover:ms-1">→</span></p>
              <p className="mt-2 text-sm text-titanium">{s.text}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
