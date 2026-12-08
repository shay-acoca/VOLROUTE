import { useSyncExternalStore } from 'react';
import { DEFAULT_PRICES, type Prices } from './core';

/** Everything personal stays in this browser (localStorage). No account, no server. */
export interface GarageCar {
  uid: string;
  vehicleId: string;
  nickname?: string;
  odometerKm?: number;
  socPct?: number;
}

export interface ChargeEntry {
  uid: string;
  carUid: string;
  date: string;
  kwh: number;
  cost: number;
  where: 'home' | 'public-ac' | 'public-dc';
}

export interface AppState {
  cars: GarageCar[];
  activeCar?: string;
  favorites: string[];
  charges: ChargeEntry[];
  care: Record<string, Record<string, { date?: string; km?: number }>>;
  prices: Prices;
  demo: boolean;
}

const KEY = 'voltroute:v1';
const EMPTY: AppState = { cars: [], favorites: [], charges: [], care: {}, prices: DEFAULT_PRICES, demo: false };

function read(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

let state: AppState = typeof localStorage === 'undefined' ? EMPTY : read();
const listeners = new Set<() => void>();

export function setState(fn: (s: AppState) => AppState) {
  state = fn(state);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode or full storage: keep in memory */
  }
  listeners.forEach((l) => l());
}

export const getState = () => state;

export function useStore<T>(select: (s: AppState) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => select(state),
    () => select(EMPTY),
  );
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export const activeCar = (s: AppState) => s.cars.find((c) => c.uid === s.activeCar) ?? s.cars[0];

export function setVehicle(vehicleId: string) {
  setState((s) => {
    const existing = s.cars.find((c) => c.vehicleId === vehicleId);
    if (existing) return { ...s, activeCar: existing.uid };
    const car: GarageCar = { uid: uid(), vehicleId, socPct: 60 };
    return { ...s, cars: [...s.cars, car], activeCar: car.uid };
  });
}

export function toggleFavorite(id: string) {
  setState((s) => ({ ...s, favorites: s.favorites.includes(id) ? s.favorites.filter((f) => f !== id) : [...s.favorites, id] }));
}

/** Demo data, clearly flagged in the UI. */
export function loadDemo() {
  const car: GarageCar = { uid: 'demo-car', vehicleId: 'tesla-model-y-rwd-2022', nickname: 'Demo car', odometerKm: 24600, socPct: 54 };
  const today = new Date();
  const day = (n: number) => new Date(today.getTime() - n * 864e5).toISOString().slice(0, 10);
  const charges: ChargeEntry[] = Array.from({ length: 10 }, (_, i) => {
    const where = i % 4 === 0 ? 'public-dc' : 'home';
    const kwh = where === 'home' ? 18 + (i % 3) * 4 : 32;
    return { uid: `demo-${i}`, carUid: car.uid, date: day(i * 5 + 1), kwh, cost: Math.round(kwh * (where === 'home' ? DEFAULT_PRICES.home : DEFAULT_PRICES.publicDc) * 10) / 10, where };
  });
  setState((s) => ({ ...s, cars: [car], activeCar: car.uid, charges, care: { [car.uid]: { 'tyre-pressure': { date: day(40) }, 'cabin-filter': { date: day(330) }, tyres: { km: 15000 } } }, demo: true }));
}

export function clearAll() {
  setState(() => EMPTY);
}
