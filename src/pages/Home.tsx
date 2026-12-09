import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useT } from '../lib/i18n';
import { HOUSING_PHOTOS, PHOTOS, type Photo } from '../data/media';
import { rangeKm } from '../lib/core';
import { wltpKwh100 } from '../data/vehicles';
import { BatteryGauge, DataTag, PhotoFrame, VehicleSelect, setSoc, useVehicle } from '../components/ui';
import { EvSchematic } from '../components/EvSchematic';
import { startDemo } from '../components/DemoTour';
import { Film } from '../film/Film';

export function Home() {
  const { t } = useT();
  const [intro, setIntro] = useState(() => {
    try {
      return !sessionStorage.getItem('voltroute:intro') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (!intro) return;
    try { sessionStorage.setItem('voltroute:intro', '1'); } catch { /* ignore */ }
    const id = setTimeout(() => setIntro(false), 1400);
    return () => clearTimeout(id);
  }, [intro]);
  useSmoothScroll();

  return (
    <>
      {intro && (
        <button className="fixed inset-0 z-50 flex cursor-default flex-col items-center justify-center bg-[#030405]" onClick={() => setIntro(false)} aria-label="Skip intro" data-testid="intro">
          <span className="film-logo text-ice">VOLTROUTE<span className="text-electric"> AI</span></span>
          <span className="mt-6 h-px w-48 overflow-hidden bg-titanium/20"><span className="block h-full w-full origin-left animate-[load_1.2s_ease-out_forwards] bg-electric" /></span>
        </button>
      )}

      <Film start={!intro} />

      <div id="after-film" tabIndex={-1} className="relative scroll-mt-16 bg-obsidian pt-16 outline-none">
        <QuickStart />
        <Services />

        <section aria-label="Beneath the surface" className="mx-auto max-w-[1440px] px-4 py-24 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <p className="eyebrow">Beneath the surface</p>
              <h2 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">Motor, battery, chassis.</h2>
              <p className="mt-4 max-w-lg text-titanium">The parts you never see are where an electric car is decided: the pack under the floor, the motors at the axles, the coolant loops between them. Explore them system by system, in 3D.</p>
              <Link to="/anatomy" className="btn btn-primary mt-8">{t('anatomy')} →</Link>
            </div>
            <div className="panel p-4"><EvSchematic soc={72} flow="drive" /></div>
          </div>
        </section>

        <section aria-label="Get started" className="mx-auto max-w-[1440px] px-4 pb-24 sm:px-6">
          <div className="panel grid gap-6 p-8 lg:grid-cols-[1.4fr_1fr] lg:items-center">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('heroTitle')}</h2>
              <p className="mt-3 text-titanium">The map opens straight away: no account, and your car and your data stay in this browser.</p>
              <button onClick={startDemo} className="mt-4 text-sm text-titanium underline-offset-4 hover:text-ice hover:underline">{t('demoTour')} · 8 steps →</button>
            </div>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              <Link to="/map" className="btn btn-primary">{t('findMyCharger')}</Link>
              <Link to="/vehicles" className="btn btn-ghost">{t('exploreEV')}</Link>
              <Link to="/route" className="btn btn-ghost" data-testid="cta-route">{t('route')}</Link>
              <Link to="/ai" className="btn btn-ghost">{t('ask')}</Link>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

/** Lenis smooth scrolling on the home page only (not with reduced motion). */
function useSmoothScroll() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let lenis: import('lenis').default | undefined;
    let raf = 0;
    let live = true;
    import('lenis').then(({ default: Lenis }) => {
      if (!live) return;
      lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, smoothWheel: true });
      const loop = (time: number) => {
        lenis?.raf(time);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    });
    return () => {
      live = false;
      cancelAnimationFrame(raf);
      lenis?.destroy();
    };
  }, []);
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
