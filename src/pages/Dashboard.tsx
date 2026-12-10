import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { careStatus } from '../lib/advice';
import { DEFAULT_PRICES, findChargers, rangeKm, type Prices } from '../lib/core';
import { CITIES, cityById } from '../data/places';
import { quickTrip } from '../lib/insights';
import { CONNECTOR_LABEL } from '../lib/core';
import { wltpKwh100 } from '../data/vehicles';
import { setState, useStore } from '../lib/store';
import { useStations } from '../lib/stations';
import { useT } from '../lib/i18n';
import { BatteryGauge, CompatBadge, DataLegend, DataTag, NeedVehicle, Note, PageHeader, Stat, Wrap, setSoc, useVehicle, fmtMin } from '../components/ui';

const EMPTY: Record<string, { date?: string; km?: number }> = {};

export default function Dashboard() {
  const { t } = useT();
  const { vehicle, soc, carUid, odometer } = useVehicle();
  const charges = useStore((s) => s.charges);
  const prices = useStore((s) => s.prices);
  const demo = useStore((s) => s.demo);
  const favorites = useStore((s) => s.favorites);
  const careLog = useStore((s) => (carUid ? s.care[carUid] : undefined)) ?? EMPTY;
  const [stations] = useStations();
  const [city, setCity] = useState('tel-aviv');
  const mine = useMemo(() => charges.filter((c) => c.carUid === carUid).sort((a, b) => b.date.localeCompare(a.date)), [charges, carUid]);
  const month = new Date().toISOString().slice(0, 7);
  const spend = mine.filter((c) => c.date.startsWith(month)).reduce((a, c) => a + c.cost, 0);
  const kwhTotal = mine.reduce((a, c) => a + c.kwh, 0);
  const ref = CITIES.find((c) => c.id === city)!;
  const near = vehicle && stations.status === 'ready' ? findChargers(vehicle, soc, ref, stations.data.stations, 'best', 1)[0] : undefined;
  const next = careStatus(new Date(), odometer, careLog).filter((c) => c.state === 'due' || c.state === 'soon')[0];

  return (
    <>
      <PageHeader eyebrow={t('dashboard')} title="Dashboard">{demo ? 'Showing demo data (fictional).' : 'Your numbers, from what you log in My Garage.'}</PageHeader>
      <Wrap className="space-y-8 pb-24">
        {!vehicle ? <NeedVehicle /> : (
          <>
            <DataLegend />
            <div className="grid gap-4 lg:grid-cols-3" data-testid="cockpit">
              <section className="panel panel-lift flex flex-col items-center gap-4 p-6 text-center" aria-label="Battery">
                <p className="label self-start">Battery and range</p>
                <BatteryGauge soc={soc}><p className="mt-1 text-sm text-titanium">≈ {rangeKm(vehicle, soc)} km</p></BatteryGauge>
                <input type="range" min={1} max={100} value={soc} onChange={(e) => setSoc(carUid, Number(e.target.value))} className="w-full accent-electric" aria-label="Battery level" />
                <dl className="grid w-full grid-cols-2 gap-3 text-start text-sm">
                  <div><dt className="label">{t('kConsumption')}</dt><dd className="mt-1">{wltpKwh100(vehicle)} kWh/100 km <DataTag kind="catalogue" /></dd></div>
                  <div><dt className="label">Range now</dt><dd className="mt-1">{rangeKm(vehicle, soc)} km <DataTag kind="estimate" /></dd></div>
                </dl>
                <p className="flex items-center gap-2 self-start text-xs text-titanium"><DataTag kind="input" /> The app is not connected to your car: the level is the one you set.</p>
              </section>

              <section className="panel flex flex-col gap-3 p-6" aria-label="Next compatible charger" data-testid="next-charger">
                <div className="flex items-center justify-between gap-2">
                  <p className="label">Next compatible charger</p>
                  <select className="field !min-h-9 !w-auto tap:!min-h-11" value={city} onChange={(e) => setCity(e.target.value)} aria-label="From">{CITIES.map((c) => <option key={c.id} value={c.id}>{c.en}</option>)}</select>
                </div>
                {near ? (
                  <>
                    <p className="text-xl font-semibold">{near.station.name}</p>
                    <div className="flex flex-wrap items-center gap-2"><CompatBadge level={near.compat.level} /><DataTag kind="mapped" /></div>
                    <dl className="grid grid-cols-2 gap-3 text-sm">
                      <div><dt className="label">{t('kDistance')}</dt><dd className="mt-1">{near.km} km <DataTag kind="estimate" /></dd></div>
                      <div><dt className="label">{t('kPower')}</dt><dd className="mt-1">{near.compat.kw ? `${near.compat.kw} kW` : 'Not mapped'}</dd></div>
                      <div><dt className="label">{t('kTo80')}</dt><dd className="mt-1">{near.chargeMinutes !== undefined ? fmtMin(near.chargeMinutes) : '—'} <DataTag kind="estimate" /></dd></div>
                      <div><dt className="label">{t('kCost')}</dt><dd className="mt-1">{near.chargeCost !== undefined ? `₪${Math.round(near.chargeCost)}` : '—'} <DataTag kind={near.station.pricePerKwh !== undefined ? 'mapped' : 'estimate'} /></dd></div>
                    </dl>
                    <p className="text-xs text-titanium">Arrival at about {near.arrivalSoc}%. Live availability is not published in open data.</p>
                    <Link to={`/map?station=${near.station.id}`} className="mt-auto text-sm text-electric tap:py-3">Open on the map →</Link>
                  </>
                ) : <p className="text-titanium">{stations.status === 'ready' ? 'No compatible station in reach from here.' : t('loading')}</p>}
              </section>

              <RouteCard from={city} />
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Main vehicle" value={`${vehicle.brand} ${vehicle.model}`} sub={`${vehicle.version} · AC Type 2 ${vehicle.acKw} kW · DC ${CONNECTOR_LABEL[vehicle.dcConnector] ?? vehicle.dcConnector} ${vehicle.dcKw} kW`} />
              <Stat label="Spent this month" value={`₪${Math.round(spend)}`} sub={`${mine.length} charges logged · ${Math.round(kwhTotal)} kWh in total`} />
              <Stat label="Last charge" value={mine[0] ? mine[0].date : '—'} sub={mine[0] ? `${mine[0].kwh} kWh · ₪${mine[0].cost}` : 'Log charges in My Garage'} />
              <div className="panel p-4"><p className="label">Next maintenance</p><p className="mt-1">{next ? `${next.item.title} — ${next.detail}` : 'Nothing due from your dates'}</p><Link to="/care" className="mt-2 inline-block text-sm tap:py-3 text-electric">Vehicle Care →</Link></div>
            </div>
            <section className="panel p-4" aria-label="Favourite stations">
              <p className="label">Favourite stations</p>
              {stations.status === 'ready' && favorites.length ? (
                <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{stations.data.stations.filter((s) => favorites.includes(s.id)).slice(0, 6).map((s) => <li key={s.id} className="text-sm"><Link to={`/map?station=${s.id}`} className="hover:text-electric">★ {s.name}</Link></li>)}</ul>
              ) : <p className="mt-2 text-sm text-titanium">Star stations on the <Link to="/map" className="text-electric">Charging Map</Link> to keep them here.</p>}
            </section>
            <History entries={mine.slice(0, 12).reverse()} />
            <Calculators prices={prices} />
          </>
        )}
      </Wrap>
    </>
  );
}

function RouteCard({ from }: { from: string }) {
  const { t } = useT();
  const { vehicle, soc } = useVehicle();
  const [to, setTo] = useState('eilat');
  const a = cityById(from);
  const b = cityById(to);
  if (!vehicle || !a || !b) return null;
  const trip = from === to ? undefined : quickTrip(vehicle, soc, a, b);
  return (
    <section className="panel flex flex-col gap-3 p-6" aria-label="Recommended route" data-testid="route-card">
      <div className="flex items-center justify-between gap-2">
        <p className="label">Trip check</p>
        <select className="field !min-h-9 !w-auto tap:!min-h-11" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To">{CITIES.map((c) => <option key={c.id} value={c.id}>{c.en}</option>)}</select>
      </div>
      <p className="text-xl font-semibold">{a.en} → {b.en}</p>
      {trip ? (
        <>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="label">{t('kDistance')}</dt><dd className="mt-1">≈ {trip.km} km <DataTag kind="estimate" /></dd></div>
            <div><dt className="label">{t('kEnergy')}</dt><dd className="mt-1">≈ {trip.kwh} kWh <DataTag kind="estimate" /></dd></div>
          </dl>
          <p className={`rounded-xl px-3 py-2 text-sm ${trip.ok ? 'bg-energy/10 text-energy' : 'bg-amber/10 text-amber'}`} data-testid="trip-verdict">
            {trip.ok ? `Direct: arrival at about ${trip.arrivalSoc}%.` : `Plan a charging stop: the trip needs about ${trip.kwh} kWh and about ${Math.max(0, Math.round((vehicle.batteryKwh * (soc - 10)) / 10) / 10)} kWh are left above the 10 % reserve.`}
          </p>
          <p className="text-xs text-titanium">Straight line × 1.3 and WLTP consumption + 10 %. The route planner uses the real road, speed, heat and climbs.</p>
          <Link to={`/route?from=${from}&to=${to}`} className="btn btn-primary mt-auto">Plan this route</Link>
        </>
      ) : <p className="text-titanium">Choose a destination.</p>}
    </section>
  );
}

function History({ entries }: { entries: { date: string; kwh: number; where: string }[] }) {
  if (!entries.length) return <p className="panel p-4 text-sm text-titanium">Energy history appears once you log charges.</p>;
  const max = Math.max(...entries.map((e) => e.kwh));
  return (
    <section className="panel p-4" aria-label="Energy history">
      <p className="label">Energy history (kWh per charge)</p>
      <svg viewBox={`0 0 ${entries.length * 40} 120`} className="mt-3 h-40 w-full" role="img" aria-label="Bar chart of recent charges">
        {entries.map((e, i) => {
          const h = (e.kwh / max) * 90;
          return (
            <g key={i}>
              <rect x={i * 40 + 8} y={100 - h} width={24} height={h} rx={4} fill={e.where === 'home' ? '#39D98A' : '#3984FF'} />
              <text x={i * 40 + 20} y={114} textAnchor="middle" fontSize={8} fill="#C3CBD4">{e.date.slice(5)}</text>
            </g>
          );
        })}
      </svg>
      <p className="text-xs text-titanium"><span className="text-energy">■</span> home <span className="ms-3 text-electric">■</span> public</p>
    </section>
  );
}

function Calculators({ prices }: { prices: Prices }) {
  const { vehicle } = useVehicle();
  const [kwh, setKwh] = useState(40);
  const [kw, setKw] = useState(11);
  const [km, setKm] = useState(1500);
  const [lPer100, setL] = useState(7);
  const [homeShare, setHomeShare] = useState(80);
  const use = vehicle ? wltpKwh100(vehicle) : 16;
  const monthKwh = (km * use) / 100;
  const mix = (homeShare / 100) * prices.home + (1 - homeShare / 100) * prices.publicDc;
  const evMonth = monthKwh * mix;
  const iceMonth = (km * lPer100) / 100 * prices.petrol;
  const setPrice = (k: keyof Prices, v: number) => setState((s) => ({ ...s, prices: { ...s.prices, [k]: v } }));
  const n = (x: number) => Math.round(x).toLocaleString('en');
  return (
    <section aria-label="Calculators" className="grid gap-4 lg:grid-cols-2">
      <div className="panel space-y-3 p-4">
        <h2 className="font-semibold">Charge cost & duration</h2>
        <label className="block"><span className="label">Energy: {kwh} kWh</span><input type="range" min={5} max={100} value={kwh} onChange={(e) => setKwh(Number(e.target.value))} className="w-full accent-electric" /></label>
        <label className="block"><span className="label">Power: {kw} kW</span><input type="range" min={3} max={250} value={kw} onChange={(e) => setKw(Number(e.target.value))} className="w-full accent-electric" /></label>
        <p className="text-sm">Home: <strong>₪{(kwh * prices.home).toFixed(1)}</strong> · Public AC: ₪{(kwh * prices.publicAc).toFixed(1)} · Public DC: ₪{(kwh * prices.publicDc).toFixed(1)}</p>
        <p className="text-sm">At {kw} kW: ~{fmtMin(Math.round((kwh / (kw * (kw > 22 ? 0.7 : 0.9))) * 60))}</p>
      </div>
      <div className="panel space-y-3 p-4">
        <h2 className="font-semibold">Monthly & yearly: electric vs petrol</h2>
        <label className="block"><span className="label">Distance per month: {km} km</span><input type="range" min={200} max={5000} step={100} value={km} onChange={(e) => setKm(Number(e.target.value))} className="w-full accent-electric" /></label>
        <label className="block"><span className="label">Charged at home: {homeShare}%</span><input type="range" min={0} max={100} step={5} value={homeShare} onChange={(e) => setHomeShare(Number(e.target.value))} className="w-full accent-electric" /></label>
        <label className="block"><span className="label">Petrol car: {lPer100} L/100 km</span><input type="range" min={4} max={14} step={0.5} value={lPer100} onChange={(e) => setL(Number(e.target.value))} className="w-full accent-electric" /></label>
        <p className="text-sm">Electric: <strong>₪{n(evMonth)}</strong>/month · ₪{n(evMonth * 12)}/year — Petrol: ₪{n(iceMonth)}/month · ₪{n(iceMonth * 12)}/year</p>
        <p className="text-sm">Home only vs public DC only: ₪{n(monthKwh * prices.home)} vs ₪{n(monthKwh * prices.publicDc)} a month.</p>
      </div>
      <div className="panel p-4 lg:col-span-2">
        <h2 className="font-semibold">Prices used (assumptions — edit to your tariff)</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {([['home', 'Home ₪/kWh'], ['publicAc', 'Public AC ₪/kWh'], ['publicDc', 'Public DC ₪/kWh'], ['petrol', 'Petrol 95 ₪/L']] as const).map(([k, l]) => (
            <label key={k}><span className="label">{l}</span><input className="field mt-1" type="number" step="0.01" min={0} value={prices[k]} onChange={(e) => setPrice(k, Number(e.target.value))} /></label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3"><Note>Defaults are rough Israeli orders of magnitude for a demo (home ₪{DEFAULT_PRICES.home}, public AC ₪{DEFAULT_PRICES.publicAc}, public DC ₪{DEFAULT_PRICES.publicDc}, petrol ₪{DEFAULT_PRICES.petrol}), not quoted tariffs. Enter yours.</Note><button className="btn btn-ghost" onClick={() => setState((s) => ({ ...s, prices: DEFAULT_PRICES }))}>Reset</button></div>
      </div>
    </section>
  );
}
