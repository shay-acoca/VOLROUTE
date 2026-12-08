import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { VEHICLES, vehicleById, vehicleLabel, type Vehicle } from '../data/vehicles';
import type { Photo } from '../data/media';
import { activeCar, setState, setVehicle, useStore } from '../lib/store';
import type { CompatLevel } from '../lib/core';
import { useT } from '../lib/i18n';

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <header className="mx-auto max-w-[1440px] px-4 pb-6 pt-10 sm:px-6 lg:pt-14">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="mt-3 max-w-4xl text-3xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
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
      <p className="mt-1 text-2xl font-semibold">{value}</p>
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
      <Link to="/vehicles" className="mt-3 inline-block text-sm text-electric underline-offset-4 hover:underline">{t('vehicles')} →</Link>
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
