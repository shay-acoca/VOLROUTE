import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { CITIES, cityById } from '../data/places';
import { DEFAULT_CONDITIONS, navLinks, type Conditions } from '../lib/core';
import { fetchRoute, planTrip, type Plan } from '../lib/planner';
import { useStations } from '../lib/stations';
import { useStore } from '../lib/store';
import { useT } from '../lib/i18n';
import { NeedVehicle, Note, PageHeader, Stat, VehicleSelect, Wrap, useVehicle, fmtMin } from '../components/ui';

export default function RoutePlanner() {
  const { t } = useT();
  const [params] = useSearchParams();
  const { vehicle, soc } = useVehicle();
  const [stations, retry] = useStations();
  const prices = useStore((s) => s.prices);
  const [from, setFrom] = useState(params.get('from') ?? 'jerusalem');
  const [to, setTo] = useState(params.get('to') ?? 'eilat');
  const [start, setStart] = useState(soc > 20 ? soc : 90);
  const [arrive, setArrive] = useState(15);
  const [cond, setCond] = useState<Conditions>({ ...DEFAULT_CONDITIONS, tempC: 30 });
  const [plan, setPlan] = useState<Plan & { source: string }>();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!vehicle || stations.status !== 'ready') return;
    const a = cityById(from)!;
    const b = cityById(to)!;
    setBusy(true);
    const route = await fetchRoute(a, b, AbortSignal.timeout(12000));
    setPlan({ ...planTrip(vehicle, route, stations.data.stations, start, arrive, cond, prices, 10, b.elevationM - a.elevationM), source: route.source });
    setBusy(false);
  };

  return (
    <>
      <PageHeader eyebrow={t('route')} title="Smart Route Planner">Distance, consumption, altitude, charging stops and battery at each step, from your car and the conditions you set. A plan is an estimate, never a guarantee.</PageHeader>
      <Wrap className="grid gap-6 pb-24 lg:grid-cols-[380px_1fr]">
        <form className="panel h-fit space-y-4 p-4" onSubmit={(e) => { e.preventDefault(); run(); }}>
          <VehicleSelect />
          <div className="grid grid-cols-2 gap-3">
            <label><span className="label">{t('from')}</span><select className="field mt-1" value={from} onChange={(e) => setFrom(e.target.value)}>{CITIES.map((c) => <option key={c.id} value={c.id}>{c.en}</option>)}</select></label>
            <label><span className="label">{t('to')}</span><select className="field mt-1" value={to} onChange={(e) => setTo(e.target.value)}>{CITIES.map((c) => <option key={c.id} value={c.id}>{c.en}</option>)}</select></label>
          </div>
          <Range label={`Battery now: ${start}%`} value={start} min={5} max={100} onChange={setStart} />
          <Range label={`Minimum on arrival: ${arrive}%`} value={arrive} min={5} max={50} onChange={setArrive} />
          <Range label={`Outside temperature: ${cond.tempC} °C`} value={cond.tempC} min={0} max={45} onChange={(v) => setCond({ ...cond, tempC: v })} />
          <Range label={`Average speed: ${cond.speedKmh} km/h`} value={cond.speedKmh} min={50} max={120} onChange={(v) => setCond({ ...cond, speedKmh: v })} />
          <label className="flex items-center gap-2 text-sm tap:min-h-11"><input type="checkbox" checked={cond.ac} onChange={(e) => setCond({ ...cond, ac: e.target.checked })} /> Air conditioning on</label>
          <button className="btn btn-primary w-full" disabled={!vehicle || stations.status !== 'ready' || busy || from === to} data-testid="plan-trip">{busy ? t('loading') : t('plan')}</button>
          {stations.status === 'error' && <p className="text-sm text-amber" role="alert">{stations.message} <button type="button" className="underline" onClick={retry}>{t('retry')}</button></p>}
        </form>
        <section aria-live="polite">
          {!vehicle && <NeedVehicle />}
          {vehicle && !plan && <p className="panel p-6 text-titanium">Choose a trip and press “{t('plan')}”. Example: Jerusalem → Eilat.</p>}
          {plan && (
            <div className="space-y-4" data-testid="plan-result">
              <div className={`panel p-4 ${plan.ok ? '' : 'border-amber'}`}>
                <p className="font-medium">{plan.ok ? `Arrival at about ${plan.arrivalSoc}% with ${plan.stops.length} stop${plan.stops.length === 1 ? '' : 's'} (safety margin ${plan.arrivalSoc - arrive} points above your minimum).` : 'No safe plan with the known stations and these settings.'}</p>
                <p className="mt-1 text-xs text-titanium">Route: {plan.source === 'router' ? 'road network (OSRM)' : 'straight-line estimate × 1.3 (router unavailable)'}.</p>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label={t('kDistance')} value={`${plan.km} km`} />
                <Stat label="Driving" value={fmtMin(plan.driveMinutes)} />
                <Stat label={t('kConsumption')} value={`${plan.kwh100}`} sub={`kWh/100 km · ${plan.energyKwh} kWh total`} />
                <Stat label="Charging" value={fmtMin(plan.chargeMinutes)} sub={`~₪${plan.cost}`} />
              </div>
              <BatteryChart plan={plan} min={arrive} />
              <ol className="space-y-2">
                <li className="panel p-3 text-sm">Start · {cityById(from)!.en} · {start}%</li>
                {plan.stops.map((s, i) => (
                  <li key={s.station.id} className="panel p-3 text-sm">
                    <p className="font-medium">Stop {i + 1}: {s.station.name} <span className="text-titanium">(km {s.atKm})</span></p>
                    <p className="text-titanium">Arrive {s.arriveSoc}% → leave {s.leaveSoc}% · ~{fmtMin(s.minutes)} at ~{s.kw} kW · ~₪{s.cost}</p>
                    <a className="text-xs text-electric" href={navLinks(s.station).waze} target="_blank" rel="noreferrer">Open in Waze</a>
                  </li>
                ))}
                <li className="panel p-3 text-sm">Arrival · {cityById(to)!.en} · ~{plan.arrivalSoc}%</li>
              </ol>
              <Note>{plan.notes.join(' ')} Costs use mapped station prices when known, otherwise the assumptions in Dashboard → Prices. Consumption: WLTP-based, adjusted for speed, temperature, A/C and the net altitude change.</Note>
            </div>
          )}
        </section>
      </Wrap>
    </>
  );
}

function BatteryChart({ plan, min }: { plan: Plan; min: number }) {
  const W = 640, H = 180, P = 28;
  const x = (km: number) => P + (km / Math.max(1, plan.km)) * (W - 2 * P);
  const y = (soc: number) => H - P - (Math.max(0, soc) / 100) * (H - 2 * P);
  const d = plan.profile.map((p, i) => `${i ? 'L' : 'M'}${x(p.km).toFixed(1)},${y(p.soc).toFixed(1)}`).join(' ');
  return (
    <figure className="panel p-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Battery level along the trip, from ${plan.profile[0]?.soc}% to ${plan.arrivalSoc}%`}>
        {[0, 25, 50, 75, 100].map((g) => <g key={g}><line x1={P} x2={W - P} y1={y(g)} y2={y(g)} stroke="#C3CBD4" strokeOpacity="0.1" /><text x={4} y={y(g) + 4} fontSize="9" fill="#C3CBD4">{g}%</text></g>)}
        <line x1={P} x2={W - P} y1={y(min)} y2={y(min)} stroke="#F5B14C" strokeDasharray="4 4" strokeOpacity="0.7" />
        <path d={d} fill="none" stroke="#39D98A" strokeWidth="2.5" />
        {plan.stops.map((s) => <circle key={s.station.id} cx={x(s.atKm)} cy={y(s.leaveSoc)} r="4" fill="#3984FF" />)}
        <text x={W - P} y={H - 6} fontSize="9" fill="#C3CBD4" textAnchor="end">{plan.km} km</text>
      </svg>
      <figcaption className="mt-1 text-xs text-titanium">Battery along the trip (estimate). Blue dots: charging stops. Dashed line: your minimum on arrival.</figcaption>
    </figure>
  );
}

function Range({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input type="range" className="mt-1 w-full accent-electric" value={value} min={min} max={max} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
