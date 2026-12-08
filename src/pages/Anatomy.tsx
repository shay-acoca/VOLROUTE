import { useEffect, useRef, useState } from 'react';
import { EvSchematic, type Part } from '../components/EvSchematic';
import { Ev3D, reducedMotion, webglAvailable } from '../components/Ev3D';
import type { PartId, Stage } from '../three/stage';
import { PhotoFrame, useVehicle } from '../components/ui';
import { PHOTOS, type Photo } from '../data/media';
import { vehicleLabel } from '../data/vehicles';

const CHAPTERS: { id: Exclude<Part, 'none'>; n: string; title: string; flow?: 'drive' | 'regen' | 'charge'; photo?: Photo; points: string[] }[] = [
  { id: 'battery', n: '01', title: 'Battery Architecture', points: ['Thousands of cells grouped in modules, in a flat pack under the floor: low centre of gravity, protected structure.', 'Capacity (kWh) is the energy stored; range depends on it and on consumption (kWh/100 km).', 'A high-voltage pack (around 400 V or 800 V depending on the car) feeds the motors; a battery management system watches every cell group.', 'Thermal management keeps the cells in a safe temperature window for power, charging speed and longevity.'] },
  { id: 'motor', n: '02', title: 'Electric Motor', flow: 'drive', points: ['An inverter turns the battery’s direct current into alternating current for the motor.', 'The motor converts electrical energy into rotation with high efficiency compared with a combustion engine.', 'Most EVs use a single fixed gear: full torque from standstill, smooth acceleration.'] },
  { id: 'charging', n: '03', title: 'Charging Technology', flow: 'charge', photo: PHOTOS.myPort, points: ['AC charging (Type 2 in Israel): the car’s onboard charger converts the current; power is limited by the car (often 7–11 kW, sometimes 22 kW).', 'DC fast charging (CCS2 in Israel): the station converts the current and feeds the battery directly, at tens to hundreds of kW.', 'DC power drops as the battery fills: the fastest part is usually up to about 80%.'] },
  { id: 'thermal', n: '04', title: 'Thermal Management', points: ['Coolant loops and a heat pump or chiller move heat away from, or into, the battery.', 'Heat speeds up battery ageing; cars cool the pack in summer, sometimes while parked.', 'Preconditioning brings the battery to the right temperature before fast charging.'] },
  { id: 'regen', n: '05', title: 'Regenerative Braking', flow: 'regen', points: ['When you lift off or brake, the motor works as a generator.', 'Part of the kinetic energy goes back into the battery instead of becoming heat in the brakes.', 'How much is recovered depends on speed, battery charge level and temperature.'] },
  { id: 'cockpit', n: '06', title: 'Intelligent Cockpit', photo: PHOTOS.myDash, points: ['The central screen shows charge level, range and consumption in real time.', 'Navigation can plan charging stops and precondition the battery on the way.', 'VoltRoute adds an independent view: compatible chargers across networks, with the reasons for each recommendation.'] },
];

export default function Anatomy() {
  const { vehicle } = useVehicle();
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLElement | null)[]>([]);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
    }, { rootMargin: '-45% 0px -45% 0px' });
    refs.current.forEach((r) => r && io.observe(r));
    return () => io.disconnect();
  }, []);
  const ch = CHAPTERS[active]!;
  const [gl, setGl] = useState(() => webglAvailable());
  const stage = useRef<Stage | null>(null);
  const soc = vehicle ? 80 : 72;
  const goTo = (i: number) => refs.current[i]?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' });
  useEffect(() => {
    stage.current?.showPart(ch.id);
  }, [ch.id]);
  useEffect(() => {
    stage.current?.setSoc(soc);
  }, [soc]);
  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
      <header className="pt-12">
        <p className="eyebrow">Electric Anatomy</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-6xl"><span className="metal">THE ANATOMY OF ELECTRIC</span></h1>
        <p className="mt-4 max-w-2xl text-titanium">Scroll through the six systems of an electric car. {vehicle ? `Figures adapt to your ${vehicleLabel(vehicle)} where they are known.` : 'Select your car to see its own figures.'}</p>
      </header>
      <div className="grid gap-10 pb-24 lg:grid-cols-[1.25fr_1fr]">
        <div className="sticky top-16 z-0 h-fit self-start pt-8">
          {gl ? (
            <>
              <div className="panel relative aspect-[16/11] overflow-hidden bg-[radial-gradient(ellipse_at_50%_65%,rgba(57,132,255,0.18),transparent_65%)]">
                <Ev3D
                  interactive
                  label={`Original 3D model of an electric car, ${ch.title} highlighted`}
                  onReady={(s) => {
                    stage.current = s;
                    s.setSoc(soc);
                    s.showPart(ch.id);
                    s.onPick((p: PartId) => goTo(CHAPTERS.findIndex((c) => c.id === p)));
                  }}
                  onFail={() => setGl(false)}
                />
              </div>
              <div className="mt-3 flex flex-wrap justify-center gap-2" role="group" aria-label="Systems">
                {CHAPTERS.map((c, i) => (
                  <button key={c.id} type="button" onClick={() => goTo(i)} aria-pressed={i === active} data-testid={`part-${c.id}`} className={`rounded-full border px-3 py-1 text-xs transition ${i === active ? 'border-electric bg-electric/15 text-ice' : 'border-titanium/20 text-titanium hover:border-titanium/50'}`}>
                    {c.title}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-center text-xs text-titanium">Original 3D model of a generic electric car, not a specific model. Drag to turn it; click a part to open its chapter.</p>
            </>
          ) : (
            <>
              {ch.photo ? <PhotoFrame photo={ch.photo} className="panel aspect-[16/10]" /> : <div className="panel p-4"><EvSchematic focus={ch.id} flow={ch.flow ?? 'none'} soc={soc} /></div>}
              <p className="mt-3 text-center text-xs text-titanium">{ch.photo ? ch.photo.alt : 'Technical illustration of the system, not a specific model.'}</p>
            </>
          )}
        </div>
        <div>
          {CHAPTERS.map((c, i) => (
            <section key={c.id} ref={(el) => { refs.current[i] = el; }} data-i={i} className="flex min-h-[75vh] flex-col justify-center py-10" aria-labelledby={`ch-${c.id}`}>
              <p className="font-mono text-sm text-electric">Chapter {c.n}</p>
              <h2 id={`ch-${c.id}`} className="mt-2 text-3xl font-semibold sm:text-4xl">{c.title}</h2>
              <ul className="mt-5 space-y-3 text-titanium">{c.points.map((p) => <li key={p} className="border-s border-electric/40 ps-4">{p}</li>)}</ul>
              {vehicle && c.id === 'battery' && <p className="mt-5 text-sm">Your car: <strong>{vehicle.batteryKwh} kWh</strong> usable, {vehicle.chemistry}, {vehicle.wltpKm} km WLTP (EV Database, European specification).</p>}
              {vehicle && c.id === 'charging' && <p className="mt-5 text-sm">Your car: AC up to <strong>{vehicle.acKw} kW</strong>, DC up to <strong>{vehicle.dcKw} kW</strong> via {vehicle.dcConnector.toUpperCase()}.</p>}
              {gl && c.photo && <PhotoFrame photo={c.photo} className="panel mt-6 aspect-[16/9] max-w-md" />}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
