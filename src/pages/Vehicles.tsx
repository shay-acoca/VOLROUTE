import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { VEHICLES, evdbUrl, vehicleById, vehicleLabel, wltpKwh100, type Vehicle } from '../data/vehicles';
import { CAR_PHOTOS } from '../data/media';
import { DEFAULT_PRICES, estimateCharge } from '../lib/core';
import { setVehicle } from '../lib/store';
import { useT } from '../lib/i18n';
import { Note, PageHeader, PhotoFrame, Wrap, useVehicle, fmtMin } from '../components/ui';

export default function Vehicles() {
  const { id } = useParams();
  const detail = vehicleById(id);
  const { t } = useT();
  const [brand, setBrand] = useState('');
  const [cmp, setCmp] = useState<string[]>([]);
  const brands = useMemo(() => [...new Set(VEHICLES.map((v) => v.brand))], []);
  const list = VEHICLES.filter((v) => !brand || v.brand === brand);
  if (detail) return <VehicleDetail v={detail} />;
  return (
    <>
      <PageHeader eyebrow={t('vehicles')} title="Electric Vehicle Showroom">One entry per version and sales period, never mixed. Every figure was checked against EV Database (European specification) on 8 December 2026; Israeli-market versions can differ.</PageHeader>
      <Wrap className="pb-24">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Brand">
          <button onClick={() => setBrand('')} className={`rounded-full px-3 py-1.5 text-sm ${!brand ? 'bg-electric text-white' : 'bg-carbon text-titanium'}`}>All ({VEHICLES.length})</button>
          {brands.map((b) => <button key={b} onClick={() => setBrand(b)} className={`rounded-full px-3 py-1.5 text-sm ${brand === b ? 'bg-electric text-white' : 'bg-carbon text-titanium'}`}>{b}</button>)}
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((v) => {
            const photo = CAR_PHOTOS[v.modelId];
            return (
              <article key={v.id} className="panel group overflow-hidden" data-testid="vehicle-card">
                <div className="relative h-44 bg-gradient-to-br from-carbon to-obsidian">
                  {photo ? <PhotoFrame photo={photo} className="h-full transition duration-700 group-hover:scale-[1.03]" /> : <p className="absolute bottom-4 start-4 text-sm uppercase tracking-[0.3em] text-titanium">{v.brand}</p>}
                  <span className="absolute start-3 top-3 rounded-full bg-obsidian/75 px-2 py-0.5 text-[11px] text-titanium">{v.chemistry}</span>
                </div>
                <div className="p-4">
                  <h2 className="text-xl font-semibold">{v.brand} {v.model}</h2>
                  <p className="text-sm text-titanium">{v.version} · {v.period}</p>
                  <dl className="mt-3 grid grid-cols-4 gap-2 text-sm">
                    <div><dt className="label">Battery</dt><dd>{v.batteryKwh} kWh</dd></div>
                    <div><dt className="label">WLTP</dt><dd>{v.wltpKm} km</dd></div>
                    <div><dt className="label">DC</dt><dd>{v.dcKw} kW</dd></div>
                    <div><dt className="label">10→80</dt><dd>{v.dc1080Min} min</dd></div>
                  </dl>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button className="btn btn-primary !min-h-9 text-xs" onClick={() => setVehicle(v.id)}>{t('setVehicle')}</button>
                    <Link to={`/vehicles/${v.id}`} className="btn btn-ghost !min-h-9 text-xs">Details</Link>
                    <label className="btn btn-ghost !min-h-9 text-xs"><input type="checkbox" checked={cmp.includes(v.id)} onChange={(e) => setCmp((c) => (e.target.checked ? [...c, v.id].slice(-3) : c.filter((x) => x !== v.id)))} /> {t('compare')}</label>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        <p className="mt-6 text-xs text-titanium">Still to add once their Israeli versions are confirmed: Geely Geometry C and EX5, Mercedes-Benz, Audi, Porsche, Skoda, Smart, Renault, Nissan, Peugeot. Photos show the model; the version pictured can differ (see each caption).</p>
        {cmp.length > 1 && <Compare ids={cmp} />}
      </Wrap>
    </>
  );
}

function specRows(v: Vehicle): [string, string][] {
  const ac = estimateCharge(v, v.acKw, false, 10, 100, DEFAULT_PRICES);
  return [
    ['Version / period', `${v.version} · ${v.period}`],
    ['Usable battery', `${v.batteryKwh} kWh`],
    ['Battery type', v.chemistry],
    ['WLTP range', `${v.wltpKm} km`],
    ['WLTP rated consumption', `${(v.ratedWhKm / 10).toFixed(1)} kWh/100 km`],
    ['AC max', `${v.acKw} kW (Type 2)`],
    ['DC max', `${v.dcKw} kW (${v.dcConnector.toUpperCase()})`],
    ['DC 10→80%', `${v.dc1080Min} min`],
    ['AC 10→100% (estimate)', `~${fmtMin(ac.minutes)}`],
  ];
}

function Compare({ ids }: { ids: string[] }) {
  const cars = ids.map((i) => vehicleById(i)!).filter(Boolean);
  const rows = cars.map(specRows);
  return (
    <section className="panel mt-8 overflow-x-auto p-4" aria-label="Vehicle comparison">
      <h2 className="text-lg font-semibold">Comparison</h2>
      <table className="mt-3 w-full min-w-[560px] text-sm">
        <thead><tr><th />{cars.map((c) => <th key={c.id} className="p-2 text-start">{c.brand} {c.model}<br /><span className="font-normal text-titanium">{c.version}</span></th>)}</tr></thead>
        <tbody>{rows[0]!.map((r, i) => <tr key={r[0]} className="border-t border-titanium/10"><th className="p-2 text-start font-normal text-titanium">{r[0]}</th>{rows.map((rr, k) => <td key={k} className="p-2">{rr[i]![1]}</td>)}</tr>)}</tbody>
      </table>
    </section>
  );
}

function VehicleDetail({ v }: { v: Vehicle }) {
  const { t } = useT();
  const { vehicle } = useVehicle();
  const photo = CAR_PHOTOS[v.modelId];
  return (
    <>
      <PageHeader eyebrow={v.brand} title={`${v.model} ${v.version}`} />
      <Wrap className="grid gap-6 pb-24 lg:grid-cols-2">
        <div className="space-y-4">
          {photo && <PhotoFrame photo={photo} eager className="panel aspect-[16/10]" />}
          <dl className="panel divide-y divide-titanium/10 p-2">
            {specRows(v).map(([k, val]) => <div key={k} className="flex justify-between gap-4 p-3 text-sm"><dt className="text-titanium">{k}</dt><dd className="text-end">{val}</dd></div>)}
          </dl>
        </div>
        <div className="space-y-4">
          <button className="btn btn-primary" onClick={() => setVehicle(v.id)} disabled={vehicle?.id === v.id}>{vehicle?.id === v.id ? '✓ My vehicle' : t('setVehicle')}</button>
          <Note>Checked on {v.checked} against <a className="text-electric underline" href={evdbUrl(v)} target="_blank" rel="noreferrer">EV Database</a> (European specification of this exact version). Range math in VoltRoute uses {wltpKwh100(v)} kWh/100 km (usable battery ÷ WLTP range). Check your own car’s documents for Israeli-market differences.</Note>
          <div className="panel p-4 text-sm text-titanium">
            <h2 className="font-semibold text-ice">Manufacturer guidance</h2>
            <p className="mt-2">{v.chemistry === 'LFP' ? 'LFP battery: many manufacturers allow or recommend regular full charges (Tesla asks LFP owners to charge to 100% at least once a week).' : 'NMC battery: most manufacturers suggest a daily limit below 100% and a full charge before long trips.'} Your owner’s manual is the reference. See <Link className="text-electric" to="/battery">Battery Health</Link> and <Link className="text-electric" to="/care">Vehicle Care</Link>.</p>
          </div>
          <Link to="/vehicles" className="text-sm text-electric">← {vehicleLabel(v)} · all vehicles</Link>
        </div>
      </Wrap>
    </>
  );
}
