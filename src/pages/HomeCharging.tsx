import { useState } from 'react';
import { Link } from 'react-router';
import { HOME_CHARGERS, HOUSING, type Housing } from '../data/chargers';
import { HOUSING_PHOTOS } from '../data/media';
import { adviseHome } from '../lib/advice';
import { useT } from '../lib/i18n';
import { ChargerArt } from '../components/ChargerArt';
import { NeedVehicle, Note, PageHeader, PhotoFrame, VehicleSelect, Wrap, useVehicle } from '../components/ui';

const OPTIONS = [
  ['Wall-mounted', 'Compact, close to the car; the usual choice in garages and on house walls.'],
  ['Pedestal', 'For parking spaces away from a wall, driveways and shared car parks.'],
  ['Indoor', 'Protected from sun, rain and dust; a short cable run is often possible.'],
  ['Outdoor', 'Needs an outdoor-rated unit (IP54 or better) and protected cabling.'],
  ['Smart power management', 'Shares the supply with the house or other cars so the main breaker never trips.'],
] as const;

export default function HomeCharging() {
  const { t } = useT();
  const { vehicle } = useVehicle();
  const [housing, setHousing] = useState<Housing>('garage');
  const [dailyKm, setDailyKm] = useState(50);
  const [hours, setHours] = useState(8);
  const [supply, setSupply] = useState<'single' | 'three' | 'unknown'>('unknown');
  const [budget, setBudget] = useState('');
  const [cmp, setCmp] = useState<string[]>([]);
  const advice = vehicle ? adviseHome({ vehicle, housing, dailyKm, hours, supply, budgetIls: Number(budget) || undefined }) : undefined;
  const h = HOUSING.find((x) => x.id === housing)!;
  const photo = HOUSING_PHOTOS[housing];

  return (
    <>
      <PageHeader eyebrow={t('homeCharging')} title="Home Charging Studio">Where you park decides the right charger. Pick your place, tell us how you drive, and get chargers that fit — not the most powerful or the most expensive.</PageHeader>
      <Wrap className="pb-24">
        <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
          {photo && <PhotoFrame photo={photo} eager className="panel aspect-[16/9]" />}
          <div className="panel flex flex-col p-5">
            <p className="eyebrow">{h.mount}</p>
            <h2 className="mt-2 text-3xl font-semibold">{h.title}</h2>
            <p className="label mt-5">Advantages</p>
            <ul className="mt-1 list-disc ps-5 text-sm text-titanium">{h.pros.map((p) => <li key={p}>{p}</li>)}</ul>
            <p className="label mt-4">Constraints</p>
            <ul className="mt-1 list-disc ps-5 text-sm text-titanium">{h.limits.map((p) => <li key={p}>{p}</li>)}</ul>
            <p className="mt-auto pt-4 text-xs text-titanium">Illustrative photograph. No installation shown here is technically validated.</p>
          </div>
        </div>
        <div className="mt-4 flex snap-x gap-3 overflow-x-auto pb-2" role="radiogroup" aria-label="Where you park" data-testid="housing">
          {HOUSING.map((x) => {
            const p = HOUSING_PHOTOS[x.id];
            const on = housing === x.id;
            return (
              <button key={x.id} role="radio" aria-checked={on} onClick={() => setHousing(x.id)} className={`group w-40 shrink-0 snap-start overflow-hidden rounded-2xl border text-start transition sm:w-44 ${on ? 'border-electric bg-electric/10' : 'border-titanium/10 bg-carbon hover:border-titanium/30'}`}>
                <span className="block aspect-[4/3] overflow-hidden bg-obsidian">{p && <img src={p.src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />}</span>
                <span className={`block px-3 py-2 text-sm ${on ? 'text-ice' : 'text-titanium'}`}>{x.title}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {OPTIONS.map(([k, v]) => <div key={k} className="panel p-4 text-sm"><p className="font-medium">{k}</p><p className="mt-1 text-titanium">{v}</p></div>)}
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-[360px_1fr]">
          <form className="panel h-fit space-y-4 p-4" onSubmit={(e) => e.preventDefault()}>
            <VehicleSelect />
            <label className="block"><span className="label">Daily distance: {dailyKm} km</span><input type="range" min={10} max={250} step={5} value={dailyKm} onChange={(e) => setDailyKm(Number(e.target.value))} className="w-full accent-electric" /></label>
            <label className="block"><span className="label">Hours parked at home: {hours} h</span><input type="range" min={2} max={14} value={hours} onChange={(e) => setHours(Number(e.target.value))} className="w-full accent-electric" /></label>
            <label className="block"><span className="label">Electrical supply (if known)</span>
              <select className="field mt-1" value={supply} onChange={(e) => setSupply(e.target.value as typeof supply)}><option value="unknown">I don’t know</option><option value="single">Single-phase</option><option value="three">Three-phase</option></select>
            </label>
            <label className="block"><span className="label">Budget (₪, optional)</span><input className="field mt-1" inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value.replace(/\D/g, ''))} /></label>
            <Link to="/home-charging/visualizer" className="btn btn-ghost w-full">Try a charger on a photo of your home →</Link>
          </form>
          <section aria-live="polite">
            {!advice ? <NeedVehicle /> : (
              <div className="space-y-4" data-testid="home-advice">
                <div className="panel p-4">
                  <p className="text-lg font-semibold">{advice.targetKw} kW is enough for you</p>
                  <p className="text-sm text-titanium">About {advice.dailyKwh} kWh a day, so ~{advice.hoursNeeded} h of charging a night.</p>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {advice.picks.slice(0, 4).map(({ charger, reasons }, i) => (
                    <article key={charger.id} className="panel flex gap-4 p-4">
                      <div className="w-16 shrink-0"><ChargerArt shape={charger.shape} color="#C3CBD4" /></div>
                      <div className="min-w-0 text-sm">
                        <p className="font-semibold">{i === 0 && <span className="me-2 rounded-full bg-energy/15 px-2 py-0.5 text-xs text-energy">Best match</span>}{charger.brand} {charger.model}</p>
                        <ul className="mt-2 list-disc space-y-1 ps-4 text-titanium">{reasons.slice(0, 4).map((r) => <li key={r}>{r}</li>)}</ul>
                      </div>
                    </article>
                  ))}
                </div>
                <Note>{advice.notes.join(' ')} No wiring instructions are given here on purpose.</Note>
              </div>
            )}
          </section>
        </div>

        <section className="mt-12" aria-label="Home charger catalogue">
          <h2 className="text-2xl font-semibold">Catalogue and comparison</h2>
          <p className="mt-1 text-sm text-titanium">Tick up to three chargers to compare them side by side.</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="text-titanium"><tr>{['', 'Charger', '1-phase', '3-phase', 'Connector', 'Mount', 'Cable', 'Rating', 'Wi-Fi', 'Load mgmt', 'Warranty', 'Price', 'Link'].map((x) => <th key={x} className="p-2 text-start font-normal">{x}</th>)}</tr></thead>
              <tbody>{HOME_CHARGERS.map((c) => (
                <tr key={c.id} className={`border-t border-titanium/10 ${cmp.includes(c.id) ? 'bg-electric/5' : ''}`}>
                  <td className="p-2"><input type="checkbox" aria-label={`Compare ${c.brand} ${c.model}`} checked={cmp.includes(c.id)} onChange={(e) => setCmp((x) => (e.target.checked ? [...x, c.id].slice(-3) : x.filter((y) => y !== c.id)))} /></td>
                  <td className="p-2">{c.brand} {c.model}</td><td>{c.singlePhaseKw} kW</td><td>{c.threePhaseKw} kW</td><td>{c.connector}</td><td>{c.mount}</td><td>{c.cableM ? `${c.cableM} m` : '—'}</td><td>{c.ip}</td><td>{c.wifi ? 'Yes' : 'No'}</td><td>{c.loadManagement ? 'Yes' : 'No'}</td><td className="text-titanium">To confirm</td><td className="text-titanium">Not verified</td><td><a className="text-electric" href={c.link} target="_blank" rel="noreferrer">Official</a></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {cmp.length > 1 && (
            <div className="mt-4 grid gap-3 md:grid-cols-3" aria-label="Charger comparison" role="region">
              {cmp.map((id) => { const c = HOME_CHARGERS.find((x) => x.id === id)!; return (
                <div key={id} className="panel p-4 text-sm"><div className="mx-auto h-28 w-14"><ChargerArt shape={c.shape} color="#C3CBD4" /></div><p className="mt-3 font-semibold">{c.brand} {c.model}</p><p className="text-titanium">{c.singlePhaseKw}/{c.threePhaseKw} kW · {c.connector} · {c.ip}{c.cableM ? ` · ${c.cableM} m` : ''}</p><p className="mt-1 text-titanium">{[c.wifi && 'Wi-Fi', c.loadManagement && 'load management', c.rfid && 'RFID'].filter(Boolean).join(' · ')}</p></div>
              ); })}
            </div>
          )}
          <p className="mt-3 text-xs text-titanium">Specs from manufacturer documentation (versions vary by market). Product drawings are generic illustrations. Warranty and Israeli prices are to be confirmed with an authorised importer before any purchase.</p>
        </section>
      </Wrap>
    </>
  );
}
