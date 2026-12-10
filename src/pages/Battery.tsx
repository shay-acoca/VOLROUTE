import { useState } from 'react';
import { Link } from 'react-router';
import { batteryGuides } from '../lib/advice';
import { consumption, DEFAULT_CONDITIONS, type Conditions } from '../lib/core';
import { wltpKwh100 } from '../data/vehicles';
import { useStore } from '../lib/store';
import { useT } from '../lib/i18n';
import { EvSchematic } from '../components/EvSchematic';
import { Note, PageHeader, Stat, VehicleSelect, Wrap, setSoc, useVehicle } from '../components/ui';

export default function Battery() {
  const { vehicle, soc, carUid } = useVehicle();
  const guides = batteryGuides(vehicle);
  return (
    <>
      <PageHeader eyebrow="Battery Health" title="Battery Intelligence & Longevity">How your battery stores energy, what the numbers mean and how to keep it healthy — adapted to your car’s battery type.</PageHeader>
      <Wrap className="grid gap-6 pb-10 lg:grid-cols-[1.3fr_1fr]">
        <div className="panel p-4"><EvSchematic focus="battery" soc={soc} /></div>
        <div className="space-y-4">
          <VehicleSelect />
          <label className="block"><span className="label">SOC — charge level you see now: {soc}%</span>
            <input type="range" min={0} max={100} value={soc} onChange={(e) => setSoc(carUid, Number(e.target.value))} className="w-full accent-electric" disabled={!carUid} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Energy available" value={vehicle ? `${Math.round(vehicle.batteryKwh * soc) / 100} kWh` : '—'} sub={vehicle ? `of ${vehicle.batteryKwh} kWh usable (new)` : undefined} />
            <Stat label="SOH" value="Not available" sub="Needs diagnostic data from the car or a certified test" />
          </div>
          <Note>Battery temperature and cycle counts appear only when real data exists (e.g. an official manufacturer connection, not available yet). VoltRoute never estimates a state of health.</Note>
        </div>
      </Wrap>
      <Wrap className="pb-10">
        <h2 className="text-2xl font-semibold">Guides{vehicle ? ` for ${vehicle.chemistry} batteries` : ''}</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {guides.map((g) => <details key={g.id} className="panel p-4" open={g.id === 'daily'}><summary className="tap:py-2.5 cursor-pointer font-medium">{g.title}</summary><p className="mt-2 text-sm leading-relaxed text-titanium">{g.body}</p></details>)}
        </div>
      </Wrap>
      <History />
      <Optimizer />
    </>
  );
}

function History() {
  const { carUid } = useVehicle();
  const all = useStore((s) => s.charges);
  const mine = all.filter((c) => c.carUid === carUid).sort((a, b) => a.date.localeCompare(b.date));
  const total = mine.reduce((a, c) => a + c.kwh, 0);
  const cost = mine.reduce((a, c) => a + c.cost, 0);
  const dc = mine.filter((c) => c.where === 'public-dc').reduce((a, c) => a + c.kwh, 0);
  const home = mine.filter((c) => c.where === 'home').reduce((a, c) => a + c.kwh, 0);
  const last = mine.slice(-12);
  const max = Math.max(1, ...last.map((c) => c.kwh));
  return (
    <section className="mx-auto max-w-[1440px] px-4 pb-10 sm:px-6" aria-label="Charging history">
      <h2 className="text-2xl font-semibold">Charging history</h2>
      {!mine.length ? (
        <p className="mt-2 text-sm text-titanium">No charge logged yet. Add charges in <Link to="/garage" className="text-electric">My Garage</Link> (or load the demo data there) to see energy, cost and the AC/DC split.</p>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Energy charged" value={`${Math.round(total)} kWh`} sub={`${mine.length} sessions`} />
            <Stat label="Spent" value={`₪${Math.round(cost)}`} sub={`≈ ₪${(cost / total).toFixed(2)}/kWh`} />
            <Stat label="AC (home + public)" value={`${Math.round(((total - dc) / total) * 100)}%`} sub={`home ${Math.round((home / total) * 100)}%`} />
            <Stat label="DC fast" value={`${Math.round((dc / total) * 100)}%`} sub="from your log" />
          </div>
          <figure className="panel p-4">
            <div className="flex h-40 items-end gap-1.5" role="img" aria-label={`Last ${last.length} charging sessions in kWh`}>
              {last.map((c) => <div key={c.uid} className="flex flex-1 flex-col items-center gap-1"><span className="text-[10px] text-titanium">{c.kwh}</span><div className={`w-full rounded-t ${c.where === 'public-dc' ? 'bg-electric' : 'bg-energy'}`} style={{ height: `${(c.kwh / max) * 120}px` }} /></div>)}
            </div>
            <figcaption className="mt-2 text-xs text-titanium">Last sessions (kWh). Green: AC · Blue: DC. Based only on what you logged; it is not read from the car.</figcaption>
          </figure>
        </div>
      )}
    </section>
  );
}

interface Scenario { label: string; kwh100: number; used: number; left: number; cost: number; range: number }

function Optimizer() {
  const { t } = useT();
  const { vehicle, soc } = useVehicle();
  const prices = useStore((s) => s.prices);
  const [c, setC] = useState<Conditions>(DEFAULT_CONDITIONS);
  const [km, setKm] = useState(120);
  const [startSoc, setStartSoc] = useState(soc);
  const [base, setBase] = useState<number>();
  const [regen, setRegen] = useState(false);
  const [price, setPrice] = useState<number>(prices.home);
  const [saved, setSaved] = useState<Scenario>();
  const b = base ?? (vehicle ? wltpKwh100(vehicle) : 16);
  const r = consumption(b, c);
  const cap = vehicle?.batteryKwh ?? 60;
  const used = Math.round(((km * r.kwh100) / 100) * 10) / 10;
  const left = Math.max(0, Math.round(startSoc - (used / cap) * 100));
  const range = Math.round(((cap * startSoc) / 100 / r.kwh100) * 100);
  const cost = Math.round(used * price * 10) / 10;
  const now: Scenario = { label: `${c.speedKmh} km/h · ${c.tempC} °C · ${c.ac ? 'A/C' : 'no A/C'} · ${c.style}`, kwh100: r.kwh100, used, left, cost, range };
  return (
    <section id="optimizer" className="mx-auto max-w-[1440px] px-4 pb-24 sm:px-6" aria-label="Energy Optimizer">
      <h2 className="text-2xl font-semibold">Energy Optimizer</h2>
      <p className="mt-1 text-sm text-titanium">An educational estimate of how speed, temperature, A/C and driving style change consumption.</p>
      <div className="mt-4 grid gap-6 lg:grid-cols-[360px_1fr]">
        <div className="panel space-y-3 p-4">
          {([['Speed', 'speedKmh', 40, 130, ' km/h'], ['Outside temperature', 'tempC', 0, 45, ' °C']] as const).map(([l, k, mn, mx, u]) => (
            <label key={k} className="block"><span className="label">{l}: {c[k]}{u}</span><input type="range" min={mn} max={mx} value={c[k]} onChange={(e) => setC({ ...c, [k]: Number(e.target.value) })} className="w-full accent-electric" /></label>
          ))}
          <label className="block"><span className="label">Distance: {km} km</span><input type="range" min={5} max={500} step={5} value={km} onChange={(e) => setKm(Number(e.target.value))} className="w-full accent-electric" /></label>
          <label className="block"><span className="label">Battery at start: {startSoc}%</span><input type="range" min={5} max={100} value={startSoc} onChange={(e) => setStartSoc(Number(e.target.value))} className="w-full accent-electric" /></label>
          <label className="block"><span className="label">Average consumption (kWh/100 km)</span><input className="field mt-1" type="number" step="0.1" min={8} max={40} value={b} onChange={(e) => setBase(Number(e.target.value) || undefined)} /></label>
          <label className="block"><span className="label">Electricity price (₪/kWh)</span><input className="field mt-1" type="number" step="0.01" min={0} max={5} value={price} onChange={(e) => setPrice(Number(e.target.value))} /></label>
          <label className="flex items-center gap-2 text-sm tap:min-h-11"><input type="checkbox" checked={c.ac} onChange={(e) => setC({ ...c, ac: e.target.checked })} /> Climate control on</label>
          <div className="flex gap-1" role="group" aria-label="Driving style">{(['eco', 'normal', 'sporty'] as const).map((s) => <button key={s} onClick={() => setC({ ...c, style: s })} className={`flex-1 rounded-full px-3 py-1.5 text-sm capitalize tap:min-h-11 ${c.style === s ? 'bg-electric-strong text-white' : 'bg-carbon text-titanium'}`}>{s}</button>)}</div>
        </div>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label={t('kConsumption')} value={`${r.kwh100}`} sub="kWh/100 km" />
            <Stat label="Energy used" value={`${used} kWh`} />
            <Stat label="Battery left" value={`${left}%`} sub={left < 10 ? 'Below a safe reserve' : undefined} />
            <Stat label="Trip cost" value={`₪${cost}`} sub={`at ₪${price}/kWh`} />
          </div>
          <div className="panel p-4" aria-label="Scenario comparison">
            <div className="flex flex-wrap items-center gap-2"><p className="me-auto font-medium">Compare two scenarios</p><button className="btn btn-ghost !min-h-9 text-xs tap:!min-h-11" onClick={() => setSaved(now)} data-testid="save-scenario">Save as scenario A</button></div>
            {saved ? (
              <table className="mt-3 w-full text-sm"><thead className="text-titanium"><tr><th className="text-start font-normal" /><th className="text-start font-normal">A · {saved.label}</th><th className="text-start font-normal">B · {now.label}</th></tr></thead>
                <tbody>{([[t('kConsumption'), 'kwh100', ' kWh/100'], [t('kEnergy'), 'used', ' kWh'], [t('kBatteryLeft'), 'left', '%'], [t('kRange'), 'range', ' km'], [t('kCost'), 'cost', ' ₪']] as const).map(([l, k, u]) => (
                  <tr key={k} className="border-t border-titanium/10"><td className="py-1.5 text-titanium">{l}</td><td>{saved[k]}{u}</td><td>{now[k]}{u} <span className={now[k] === saved[k] ? 'text-titanium' : (k === 'left' || k === 'range' ? now[k] > saved[k] : now[k] < saved[k]) ? 'text-energy' : 'text-amber'}>({now[k] - saved[k] >= 0 ? '+' : ''}{Math.round((now[k] - saved[k]) * 10) / 10})</span></td></tr>
                ))}</tbody></table>
            ) : <p className="mt-2 text-sm text-titanium">Save the current settings, then change speed, A/C or price to see the difference.</p>}
          </div>
          <p className="text-sm text-titanium">Range at {startSoc}% in these conditions: about {range} km. Speed {sign(r.factors.speed)}, climate {sign(r.factors.climate)}, style {sign(r.factors.style)} versus the base.</p>
          <div className="panel p-4">
            <div className="flex items-center justify-between"><p className="font-medium">{regen ? 'Regenerative braking: wheels → motor → battery' : 'Driving: battery → motor → wheels'}</p><button className="btn btn-ghost !min-h-9 tap:!min-h-11 text-xs" onClick={() => setRegen((x) => !x)}>{regen ? 'Show driving' : 'Show braking'}</button></div>
            <EvSchematic focus={regen ? 'regen' : 'motor'} flow={regen ? 'regen' : 'drive'} soc={left} />
          </div>
          <Note>Educational model, not a prediction: elevation, wind, tyres, battery temperature and traffic are not included. Your car’s own estimate is the reference while driving.</Note>
        </div>
      </div>
    </section>
  );
}

const sign = (n: number) => `${n >= 0 ? '+' : ''}${n}%`;
