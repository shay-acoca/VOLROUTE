import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { VEHICLES, vehicleById, vehicleLabel, type Vehicle } from '../data/vehicles';
import type { Photo } from '../data/media';
import { activeCar, setState, setVehicle, useStore } from '../lib/store';
import type { CompatLevel } from '../lib/core';
import { useT } from '../lib/i18n';
import { socBand } from '../lib/insights';

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <header className="mx-auto max-w-[1440px] px-4 pb-6 pt-10 sm:px-6 lg:pt-14">
      <p className="eyebrow">{eyebrow}</p>
      {/* page titles in the display face of the film and the home page: one voice across the site */}
      <h1 className="display mt-3 max-w-4xl text-4xl sm:text-6xl">{title}</h1>
      {children && <div className="mt-4 max-w-3xl text-titanium">{children}</div>}
    </header>
  );
}

export const Wrap = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`mx-auto max-w-[1440px] px-4 sm:px-6 ${className}`}>{children}</div>
);

const COMPAT_STYLE: Record<CompatLevel, string> = {
  compatible: 'bg-energy/15 text-energy',
  limited: 'bg-electric/15 text-electric',
  conditional: 'bg-amber/15 text-amber',
  incompatible: 'bg-alert/15 text-alert',
  unknown: 'bg-titanium/10 text-titanium',
};

export function CompatBadge({ level }: { level: CompatLevel }) {
  const { t } = useT();
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${COMPAT_STYLE[level]}`}>{t(level)}</span>;
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-titanium/10 bg-obsidian/60 px-3 py-2 text-xs leading-relaxed text-titanium">{children}</p>;
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="panel p-4">
      <p className="label">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {sub && <p className="mt-1 text-xs text-titanium">{sub}</p>}
    </div>
  );
}

/** The car the whole site adapts to. */
export function useVehicle(): { vehicle?: Vehicle; soc: number; carUid?: string; odometer?: number } {
  const car = useStore(activeCar);
  return { vehicle: vehicleById(car?.vehicleId), soc: car?.socPct ?? 60, carUid: car?.uid, odometer: car?.odometerKm };
}

export function setSoc(uidOrUndefined: string | undefined, soc: number) {
  if (!uidOrUndefined) return;
  setState((s) => ({ ...s, cars: s.cars.map((c) => (c.uid === uidOrUndefined ? { ...c, socPct: soc } : c)) }));
}

export function VehicleSelect({ compact = false }: { compact?: boolean }) {
  const { t } = useT();
  const { vehicle } = useVehicle();
  return (
    <label className="block">
      {!compact && <span className="label">{t('myVehicle')}</span>}
      <select className="field mt-1" value={vehicle?.id ?? ''} onChange={(e) => e.target.value && setVehicle(e.target.value)} aria-label={t('myVehicle')}>
        <option value="">{t('noVehicle')}</option>
        {VEHICLES.map((v) => <option key={v.id} value={v.id}>{vehicleLabel(v)}</option>)}
      </select>
    </label>
  );
}

export function NeedVehicle() {
  const { t } = useT();
  return (
    <div className="panel p-6 text-center">
      <p className="text-titanium">{t('noVehicle')}.</p>
      <div className="mx-auto mt-4 max-w-sm"><VehicleSelect compact /></div>
      <Link to="/vehicles" className="mt-3 inline-flex items-center text-sm text-electric underline-offset-4 hover:underline tap:min-h-11">{t('vehicles')} →</Link>
    </div>
  );
}

export const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`);

/** A licensed photograph with its credit line. */
export function PhotoFrame({ photo, className = '', eager = false, caption = true }: { photo: Photo; className?: string; eager?: boolean; caption?: boolean }) {
  return (
    <figure className={`relative overflow-hidden ${className}`}>
      <img src={photo.src} alt={photo.alt} loading={eager ? 'eager' : 'lazy'} decoding="async" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
      {caption && <figcaption className="absolute bottom-1.5 end-2 rounded bg-obsidian/70 px-1.5 py-0.5 text-[10px] text-titanium">Photo: {photo.credit} · {photo.licence}</figcaption>}
    </figure>
  );
}

/** Where a number comes from. Shown next to every figure on the dashboard and the home page. */
export type DataKind = 'input' | 'catalogue' | 'mapped' | 'estimate' | 'simulation';
const KIND: Record<DataKind, [string, string]> = {
  input: ['Your input', 'border-ice/30 text-ice'],
  catalogue: ['EV Database', 'border-electric/40 text-electric'],
  mapped: ['OpenStreetMap', 'border-energy/40 text-energy'],
  estimate: ['Estimate', 'border-amber/40 text-amber'],
  simulation: ['Simulation', 'border-dashed border-titanium/50 text-titanium'],
};
export function DataTag({ kind }: { kind: DataKind }) {
  const [label, cls] = KIND[kind];
  return <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2 py-px text-[10px] font-medium uppercase tracking-[0.08em] ${cls}`}>{label}</span>;
}
export function DataLegend() {
  return (
    <p className="flex flex-wrap items-center gap-2 text-xs text-titanium" data-testid="data-legend">
      <span>Where each number comes from:</span>
      {(Object.keys(KIND) as DataKind[]).map((k) => <DataTag key={k} kind={k} />)}
    </p>
  );
}

const BAND_COLOR = { low: '#ff5d5d', mid: '#f5b14c', good: '#39d98a' } as const;
/** Battery ring: the arc length is the state of charge; the colour follows the level. */
export function BatteryGauge({ soc, size = 168, children }: { soc: number; size?: number; children?: ReactNode }) {
  const r = 70;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, soc));
  const color = BAND_COLOR[socBand(pct)];
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }} data-testid="battery-gauge">
      <svg viewBox="0 0 160 160" width={size} height={size} role="img" aria-label={`Battery ${pct}%`} className="-rotate-90">
        <circle cx="80" cy="80" r={r} fill="none" stroke="rgb(195 203 212 / 0.12)" strokeWidth="10" />
        <circle cx="80" cy="80" r={r} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} style={{ transition: 'stroke-dashoffset .6s cubic-bezier(.2,.8,.2,1), stroke .3s' }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="text-4xl font-semibold tabular-nums">{pct}<span className="text-lg text-titanium">%</span></p>
          {children}
        </div>
      </div>
    </div>
  );
}
