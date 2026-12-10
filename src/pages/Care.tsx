import { useState } from 'react';
import { careStatus, type CareKind } from '../lib/advice';
import { setState, useStore } from '../lib/store';
import { useT, type Key } from '../lib/i18n';
import { NeedVehicle, Note, PageHeader, Wrap, useVehicle } from '../components/ui';

const KIND: Record<CareKind, [Key, string]> = {
  routine: ['careRoutine', 'bg-energy/15 text-energy'],
  inspection: ['careInspection', 'bg-electric/15 text-electric'],
  professional: ['carePro', 'bg-alert/15 text-alert'],
};
const STATE: Record<string, string> = { ok: 'text-energy', soon: 'text-amber', due: 'text-alert', unknown: 'text-titanium', manual: 'text-titanium' };
const DOT: Record<string, string> = { ok: '#39D98A', soon: '#F5B14C', due: '#FF5C5C', unknown: '#C3CBD4', manual: '#C3CBD4' };
const EMPTY: Record<string, { date?: string; km?: number }> = {};

/** 13 components on a top view of a generic electric car (illustration, not a specific model). */
const PARTS: { id: string; label: string; x: number; y: number }[] = [
  { id: 'cooling', label: 'Cooling system', x: 150, y: 62 },
  { id: '12v', label: '12 V battery', x: 108, y: 100 },
  { id: 'ac', label: 'Air conditioning', x: 192, y: 100 },
  { id: 'tyres', label: 'Tyres', x: 46, y: 128 },
  { id: 'brakes', label: 'Brakes', x: 254, y: 128 },
  { id: 'wipers', label: 'Wipers', x: 150, y: 160 },
  { id: 'cabin-filter', label: 'Cabin filter', x: 112, y: 196 },
  { id: 'software', label: 'Software', x: 176, y: 218 },
  { id: 'hv-battery', label: 'High-voltage battery', x: 150, y: 310 },
  { id: 'electronics', label: 'Power electronics', x: 196, y: 400 },
  { id: 'motor', label: 'Electric motor', x: 150, y: 448 },
  { id: 'suspension', label: 'Suspension', x: 254, y: 452 },
  { id: 'charge-port', label: 'Charging port', x: 46, y: 470 },
];

export default function Care() {
  const { t } = useT();
  const { vehicle, carUid, odometer } = useVehicle();
  const log = useStore((s) => (carUid ? s.care[carUid] : undefined)) ?? EMPTY;
  const [part, setPart] = useState<string>();
  const update = (id: string, patch: { date?: string; km?: number }) => {
    if (!carUid) return;
    setState((s) => ({ ...s, care: { ...s.care, [carUid]: { ...s.care[carUid], [id]: { ...s.care[carUid]?.[id], ...patch } } } }));
  };
  const setOdo = (km: number) => carUid && setState((s) => ({ ...s, cars: s.cars.map((c) => (c.uid === carUid ? { ...c, odometerKm: km } : c)) }));
  const status = careStatus(new Date(), odometer, log);
  const worst = (id: string) => {
    const order = ['due', 'soon', 'ok', 'unknown', 'manual'];
    return status.filter((s) => s.item.part === id).map((s) => s.state).sort((a, b) => order.indexOf(a) - order.indexOf(b))[0] ?? 'manual';
  };
  const shown = part ? status.filter((s) => s.item.part === part) : status;

  return (
    <>
      <PageHeader eyebrow="Vehicle Care" title="Vehicle Health Center">Your whole car, not only the battery. Tap a component, enter the date (and odometer) of the last check and get reminders.</PageHeader>
      <Wrap className="pb-24">
        {!vehicle ? <NeedVehicle /> : (
          <>
            <div className="panel flex flex-wrap items-end gap-4 p-4">
              <p className="me-auto font-medium">{vehicle.brand} {vehicle.model} {vehicle.version} ({vehicle.period})</p>
              <label><span className="label">Odometer (km)</span><input className="field mt-1 w-40" type="number" min={0} value={odometer ?? ''} onChange={(e) => setOdo(Number(e.target.value))} /></label>
            </div>
            <div className="mt-4 grid gap-6 lg:grid-cols-[340px_1fr]">
              <figure className="panel h-fit p-4 lg:sticky lg:top-20">
                <svg viewBox="0 0 300 540" className="mx-auto w-full max-w-[300px]" role="group" aria-label="Interactive car schematic: choose a component">
                  <defs><linearGradient id="care-body" x1="0" x2="1"><stop offset="0" stopColor="#15191E" /><stop offset="0.5" stopColor="#232A31" /><stop offset="1" stopColor="#15191E" /></linearGradient></defs>
                  <path d="M150 20 C 215 20 238 50 240 110 L 244 420 C 244 490 215 520 150 520 C 85 520 56 490 56 420 L 60 110 C 62 50 85 20 150 20 Z" fill="url(#care-body)" stroke="#C3CBD4" strokeOpacity="0.35" />
                  <path d="M88 150 Q150 128 212 150 L 204 196 Q150 184 96 196 Z" fill="#3984FF" fillOpacity="0.08" stroke="#C3CBD4" strokeOpacity="0.25" />
                  <path d="M96 392 Q150 404 204 392 L 210 430 Q150 446 90 430 Z" fill="#3984FF" fillOpacity="0.06" stroke="#C3CBD4" strokeOpacity="0.2" />
                  <rect x="86" y="236" width="128" height="148" rx="10" fill="#39D98A" fillOpacity="0.07" stroke="#39D98A" strokeOpacity="0.35" strokeDasharray="4 4" />
                  {[[40, 96], [244, 96], [40, 410], [244, 410]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="16" height="62" rx="6" fill="#080A0C" stroke="#C3CBD4" strokeOpacity="0.4" />)}
                  {PARTS.map((p) => {
                    const st = worst(p.id);
                    const on = part === p.id;
                    return (
                      <g key={p.id} role="button" tabIndex={0} aria-label={`${p.label}: ${st}`} aria-pressed={on} className="cursor-pointer focus:outline-none" onClick={() => setPart(on ? undefined : p.id)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setPart(on ? undefined : p.id))} data-testid={`part-${p.id}`}>
                        {/* a wider, invisible target for fingers */}
                        <circle cx={p.x} cy={p.y} r={26} fill="transparent" />
                        <circle cx={p.x} cy={p.y} r={on ? 13 : 10} fill={DOT[st]} fillOpacity={on ? 0.35 : 0.18} stroke={DOT[st]} strokeWidth={on ? 2.5 : 1.5} />
                        <circle cx={p.x} cy={p.y} r="3.5" fill={DOT[st]} />
                      </g>
                    );
                  })}
                </svg>
                <figcaption className="mt-3 text-xs text-titanium">
                  {part ? <button className="text-electric" onClick={() => setPart(undefined)}>Show all components</button> : 'Generic illustration. Colours: green ok · amber soon · red due · grey to fill in / manufacturer schedule.'}
                </figcaption>
              </figure>
              <div>
                {part && <p className="mb-3 text-lg font-semibold">{PARTS.find((p) => p.id === part)?.label}</p>}
                <div className="grid gap-3 md:grid-cols-2">
                  {shown.map(({ item, state, detail }) => (
                    <article key={item.id} className={`panel p-4 ${part ? 'ring-1 ring-electric/40' : ''}`} data-testid="care-item">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="font-semibold">{item.title}</h2>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${KIND[item.kind][1]}`}>{t(KIND[item.kind][0])}</span>
                      </div>
                      <p className="mt-2 text-sm text-titanium">{item.what}</p>
                      <p className="mt-2 text-xs text-titanium">{item.everyMonths ? `Typical: every ${item.everyMonths} month${item.everyMonths > 1 ? 's' : ''}` : ''}{item.everyMonths && item.everyKm ? ' or ' : ''}{item.everyKm ? `every ${item.everyKm.toLocaleString('en')} km` : ''}{!item.everyMonths && !item.everyKm ? 'Per manufacturer schedule' : ''}</p>
                      {(item.everyMonths || item.everyKm) && (
                        <div className="mt-3 flex flex-wrap items-end gap-2">
                          <label className="text-xs"><span className="label">Last done</span><input className="field mt-1 !min-h-9 tap:!min-h-11" type="date" value={log[item.id]?.date ?? ''} onChange={(e) => update(item.id, { date: e.target.value })} /></label>
                          {item.everyKm && <label className="text-xs"><span className="label">At km</span><input className="field mt-1 !min-h-9 w-28 tap:!min-h-11" type="number" value={log[item.id]?.km ?? ''} onChange={(e) => update(item.id, { km: Number(e.target.value) })} /></label>}
                          <span className={`ms-auto text-sm ${STATE[state]}`}>{detail}</span>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-6"><Note>Typical intervals for electric cars, not your manufacturer’s schedule — which always takes priority. No high-voltage procedure is described here: only qualified technicians may work on the high-voltage system. Any warning light, smell or smoke: stop safely and call assistance.</Note></div>
          </>
        )}
      </Wrap>
    </>
  );
}
