import { useState } from 'react';
import { Link } from 'react-router';
import { VEHICLES, vehicleById, vehicleLabel, wltpKwh100 } from '../data/vehicles';
import { rangeKm } from '../lib/core';
import { careStatus } from '../lib/advice';
import { CAR_PHOTOS } from '../data/media';
import { clearAll, loadDemo, setState, uid, useStore, type ChargeEntry } from '../lib/store';
import { useStations } from '../lib/stations';
import { useT } from '../lib/i18n';
import { PageHeader, PhotoFrame, Wrap } from '../components/ui';

export default function Garage() {
  const { t } = useT();
  const cars = useStore((s) => s.cars);
  const active = useStore((s) => s.activeCar);
  const charges = useStore((s) => s.charges);
  const favorites = useStore((s) => s.favorites);
  const care = useStore((s) => s.care);
  const demo = useStore((s) => s.demo);
  const [stations] = useStations();
  const [add, setAdd] = useState(VEHICLES[0]!.id);
  const activeUid = active ?? cars[0]?.uid;
  const favStations = stations.status === 'ready' ? stations.data.stations.filter((s) => favorites.includes(s.id)) : [];

  const patchCar = (u: string, patch: object) => setState((s) => ({ ...s, cars: s.cars.map((c) => (c.uid === u ? { ...c, ...patch } : c)) }));
  const addCharge = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (!activeUid) return;
    const entry: ChargeEntry = { uid: uid(), carUid: activeUid, date: String(f.get('date')), kwh: Number(f.get('kwh')), cost: Number(f.get('cost')), where: f.get('where') as ChargeEntry['where'] };
    if (!entry.date || !(entry.kwh > 0)) return;
    setState((s) => ({ ...s, charges: [entry, ...s.charges] }));
    e.currentTarget.reset();
  };

  return (
    <>
      <PageHeader eyebrow={t('garage')} title="My Garage">Your cars, charging history and favourites, stored only in this browser. No connection to a real car: VoltRoute does not read or control vehicles.</PageHeader>
      <Wrap className="space-y-8 pb-24">
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-72"><span className="label">Add a car</span><select className="field mt-1" value={add} onChange={(e) => setAdd(e.target.value)}>{VEHICLES.map((v) => <option key={v.id} value={v.id}>{vehicleLabel(v)}</option>)}</select></label>
          <button className="btn btn-primary" onClick={() => setState((s) => { const c = { uid: uid(), vehicleId: add, socPct: 60 }; return { ...s, cars: [...s.cars, c], activeCar: s.activeCar ?? c.uid }; })}>Add</button>
          <div className="ms-auto flex gap-2">
            {!demo && <button className="btn btn-ghost" onClick={loadDemo} data-testid="load-demo">Load demo data</button>}
            <button className="btn btn-ghost" onClick={() => confirm('Remove all your VoltRoute data from this browser?') && clearAll()}>Clear my data</button>
          </div>
        </div>

        {!cars.length && <p className="panel p-6 text-titanium">No car yet. Add one above, or pick one in <Link to="/vehicles" className="text-electric">Vehicles</Link>.</p>}
        <div className="grid gap-4 md:grid-cols-2">
          {cars.map((c) => {
            const v = vehicleById(c.vehicleId);
            if (!v) return null;
            const mine = charges.filter((x) => x.carUid === c.uid);
            const photo = CAR_PHOTOS[v.modelId];
            const order = ['due', 'soon', 'unknown', 'ok'];
            const next = careStatus(new Date(), c.odometerKm, care[c.uid] ?? {}).filter((x) => x.state !== 'manual').sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state))[0];
            return (
              <article key={c.uid} className={`panel overflow-hidden ${c.uid === activeUid ? 'border-electric' : ''}`} data-testid="garage-car">
                {photo && <PhotoFrame photo={photo} className="aspect-[16/7]" />}
                <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div><h2 className="text-lg font-semibold">{c.nickname || `${v.brand} ${v.model}`}</h2><p className="text-xs text-titanium">{v.version} · {v.period}</p></div>
                  {c.uid === activeUid ? <span className="rounded-full bg-electric/15 px-2 py-0.5 text-xs text-electric">Active</span> : <button className="text-xs text-electric" onClick={() => setState((s) => ({ ...s, activeCar: c.uid }))}>Make active</button>}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <label><span className="label">Nickname</span><input className="field mt-1 !min-h-9 tap:!min-h-11" value={c.nickname ?? ''} onChange={(e) => patchCar(c.uid, { nickname: e.target.value })} /></label>
                  <label><span className="label">Odometer</span><input className="field mt-1 !min-h-9 tap:!min-h-11" type="number" value={c.odometerKm ?? ''} onChange={(e) => patchCar(c.uid, { odometerKm: Number(e.target.value) })} /></label>
                  <label><span className="label">Battery %</span><input className="field mt-1 !min-h-9 tap:!min-h-11" type="number" min={0} max={100} value={c.socPct ?? ''} onChange={(e) => patchCar(c.uid, { socPct: Math.min(100, Number(e.target.value)) })} /></label>
                  <div><span className="label">{t('kRange')}</span><p className="mt-2">~{rangeKm(v, c.socPct ?? 0)} km</p></div>
                </div>
                {next && <p className="mt-3 text-sm"><span className="label">Next maintenance</span> <Link to="/care" className={next.state === 'due' ? 'text-alert' : next.state === 'soon' ? 'text-amber' : 'text-titanium'}>{next.item.title} — {next.detail}</Link></p>}
                <p className="mt-3 text-xs text-titanium">WLTP use {wltpKwh100(v)} kWh/100 km · {mine.length} charge{mine.length === 1 ? '' : 's'} logged · <button className="text-alert tap:-my-3 tap:min-h-11 tap:px-1" onClick={() => setState((s) => ({ ...s, cars: s.cars.filter((x) => x.uid !== c.uid), activeCar: s.activeCar === c.uid ? undefined : s.activeCar }))}>Remove</button></p>
                </div>
              </article>
            );
          })}
        </div>

        {activeUid && (
          <section aria-label="Charging history">
            <h2 className="text-xl font-semibold">Charging history</h2>
            <form onSubmit={addCharge} className="panel mt-3 grid gap-3 p-4 sm:grid-cols-5 sm:items-end">
              <label><span className="label">Date</span><input name="date" type="date" required className="field mt-1" defaultValue={new Date().toISOString().slice(0, 10)} /></label>
              <label><span className="label">kWh</span><input name="kwh" type="number" step="0.1" min="0.1" required className="field mt-1" /></label>
              <label><span className="label">Cost ₪</span><input name="cost" type="number" step="0.1" min="0" required className="field mt-1" /></label>
              <label><span className="label">Where</span><select name="where" className="field mt-1"><option value="home">Home</option><option value="public-ac">Public AC</option><option value="public-dc">Public DC</option></select></label>
              <button className="btn btn-primary">Add charge</button>
            </form>
            <ul className="mt-3 divide-y divide-titanium/10 text-sm">
              {charges.filter((x) => x.carUid === activeUid).slice(0, 20).map((x) => <li key={x.uid} className="flex justify-between py-2"><span>{x.date} · {x.where}</span><span>{x.kwh} kWh · ₪{x.cost}</span></li>)}
            </ul>
          </section>
        )}

        <section aria-label="Favourite stations">
          <h2 className="text-xl font-semibold">Favourite stations</h2>
          {favStations.length ? <ul className="mt-3 space-y-2">{favStations.map((s) => <li key={s.id} className="panel p-3 text-sm">{s.name} <span className="text-titanium">· {s.city ?? s.address ?? ''}</span></li>)}</ul> : <p className="mt-2 text-sm text-titanium">Star stations on the <Link to="/map" className="text-electric">Charging Map</Link>.</p>}
        </section>
      </Wrap>
    </>
  );
}
