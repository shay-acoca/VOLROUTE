import type { Station } from './osm';
import type { Vehicle } from '../data/vehicles';
import { wltpKwh100 } from '../data/vehicles';

/* ------------------------------------------------------------------ geo */

export type LatLon = { lat: number; lon: number };
const R = 6371;
const rad = (d: number) => (d * Math.PI) / 180;

export function haversineKm(a: LatLon, b: LatLon) {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Straight-line distance is turned into a road estimate with this factor when no router answers. */
export const ROAD_FACTOR = 1.3;

export const navLinks = (s: LatLon) => ({
  waze: `https://waze.com/ul?ll=${s.lat},${s.lon}&navigate=yes`,
  google: `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}`,
  apple: `https://maps.apple.com/?daddr=${s.lat},${s.lon}`,
});

/* --------------------------------------------------------- compatibility */

export type CompatLevel = 'compatible' | 'limited' | 'conditional' | 'incompatible' | 'unknown';

export interface Compat {
  level: CompatLevel;
  /** best usable power for this car at this station, kW (undefined when unknown) */
  kw?: number;
  dc: boolean;
  /** connector used: Type 2, CCS2… */
  connector?: string;
  reasons: string[];
}

const isTeslaNetwork = (s: Station) => /tesla/i.test(`${s.operator ?? ''} ${s.network ?? ''} ${s.name}`);
export const CONNECTOR_LABEL: Record<string, string> = { type2: 'Type 2', type2_cable: 'Type 2 (cable)', ccs2: 'CCS2', chademo: 'CHAdeMO', type1: 'Type 1', schuko: 'Schuko', tesla: 'Tesla', gbt: 'GB/T', other: 'Other' };

/**
 * Deterministic compatibility from the connector standards used in Israel (IEC 62196: Type 2 AC,
 * CCS2 DC; CHAdeMO on a few older cars). Unknown socket data stays unknown, never "compatible".
 * Levels: compatible · limited (the station caps the car's power) · conditional (access or
 * network rules apply) · incompatible · unknown (insufficient information).
 */
export function compatibility(v: Vehicle, s: Station): Compat {
  if (!s.sockets.length) return { level: 'unknown', dc: false, reasons: ['Insufficient information: the map has no connector data for this station.'] };
  let best: { kw?: number; dc: boolean; type: string } | undefined;
  for (const sock of s.sockets) {
    const dc = sock.type === v.dcConnector;
    if (!dc && sock.type !== 'type2' && sock.type !== 'type2_cable') continue;
    const kw = sock.kw ? Math.min(sock.kw, dc ? v.dcKw : v.acKw) : undefined;
    if (!best || (dc && !best.dc) || (dc === best.dc && (kw ?? 0) > (best.kw ?? 0))) best = { kw, dc, type: sock.type };
  }
  if (!best) {
    const types = s.sockets.map((x) => CONNECTOR_LABEL[x.type] ?? x.type).join(', ');
    return { level: 'incompatible', dc: false, reasons: [`Connectors here (${types}) do not match this car (Type 2 AC, ${CONNECTOR_LABEL[v.dcConnector]} DC). No officially approved adapter applies.`] };
  }
  const b = best;
  const reasons = [b.dc ? `${CONNECTOR_LABEL[v.dcConnector]} fast charging matches this car.` : 'Type 2 AC charging matches this car.'];
  let level: CompatLevel = 'compatible';
  const stationKw = Math.max(...s.sockets.filter((x) => x.type === b.type).map((x) => x.kw ?? 0));
  if (b.kw) {
    const carMax = b.dc ? v.dcKw : v.acKw;
    const limitedByStation = stationKw > 0 && stationKw < carMax;
    reasons.push(`Usable power about ${b.kw} kW (${limitedByStation ? `the station gives ${stationKw} kW` : `the car accepts up to ${carMax} kW`}).`);
    if (limitedByStation && (b.dc ? stationKw < carMax * 0.5 : true)) level = 'limited';
  } else reasons.push('The map does not give the power of this connector.');
  if (!b.dc && b.type === 'type2') reasons.push('Untethered Type 2 socket: bring your own cable.');
  if (isTeslaNetwork(s) && v.network !== 'tesla') {
    reasons.push('Tesla network: access for other brands depends on Tesla’s policy at this site. Check the Tesla app before driving there.');
    level = 'conditional';
  } else if (s.access && !['yes', 'public'].includes(s.access)) {
    reasons.push(`Access mapped as “${s.access}”.`);
    level = 'conditional';
  }
  return { level, kw: b.kw, dc: b.dc, connector: CONNECTOR_LABEL[b.type], reasons };
}

/* -------------------------------------------------------------- charging */

export interface Prices {
  /** ILS per kWh */
  home: number;
  publicAc: number;
  publicDc: number;
  /** ILS per litre of 95 petrol, for comparisons */
  petrol: number;
}

/** Editable assumptions, shown wherever a cost is computed. */
export const DEFAULT_PRICES: Prices = { home: 0.64, publicAc: 1.5, publicDc: 2.2, petrol: 7.2 };

export interface ChargeEstimate {
  minutes: number;
  kwh: number;
  cost: number;
  priceSource: 'station' | 'assumption';
  assumptions: string[];
}

/**
 * Time to go from `fromPct` to `toPct`. AC: constant power at 90% efficiency.
 * DC: the average power falls as the battery fills (70% of the peak up to 80%, 30% above).
 */
export function estimateCharge(v: Vehicle, kw: number, dc: boolean, fromPct: number, toPct: number, prices: Prices, stationPrice?: number): ChargeEstimate {
  const from = Math.max(0, Math.min(100, fromPct));
  const to = Math.max(from, Math.min(100, toPct));
  const kwh = (v.batteryKwh * (to - from)) / 100;
  let hours: number;
  if (!dc) hours = kwh / (kw * 0.9);
  else {
    const below = (v.batteryKwh * Math.max(0, Math.min(to, 80) - from)) / 100;
    const above = kwh - below;
    hours = below / (kw * 0.7) + above / (kw * 0.3);
  }
  const price = stationPrice ?? (dc ? prices.publicDc : prices.publicAc);
  return {
    minutes: Math.round(hours * 60),
    kwh: Math.round(kwh * 10) / 10,
    cost: Math.round(kwh * price * 10) / 10,
    priceSource: stationPrice ? 'station' : 'assumption',
    assumptions: [
      dc ? 'DC: average power 70% of the usable peak up to 80%, 30% above (real curves vary by car, temperature and charger sharing).' : 'AC: constant power, 90% charging efficiency.',
      stationPrice ? `Price mapped for this station: ₪${stationPrice}/kWh.` : `Assumed price ₪${price}/kWh (edit in Dashboard → Prices).`,
    ],
  };
}

/* -------------------------------------------------------------- energy */

export interface Conditions {
  speedKmh: number;
  tempC: number;
  ac: boolean;
  style: 'eco' | 'normal' | 'sporty';
}

export const DEFAULT_CONDITIONS: Conditions = { speedKmh: 90, tempC: 25, ac: true, style: 'normal' };

/**
 * Educational consumption model, kWh/100 km: WLTP-derived base, then speed (air drag),
 * temperature with climate control, and driving style. Not a prediction for a specific trip.
 */
export function consumption(base: number, c: Conditions) {
  const speed = 1 + Math.max(-0.2, (c.speedKmh - 80) * 0.011);
  let climate = 1;
  if (c.tempC > 26 && c.ac) climate += 0.03 + (c.tempC - 26) * 0.006;
  if (c.tempC < 12) climate += (12 - c.tempC) * (c.ac ? 0.012 : 0.006);
  const style = { eco: 0.93, normal: 1, sporty: 1.14 }[c.style];
  const kwh100 = base * speed * climate * style;
  return {
    kwh100: Math.round(kwh100 * 10) / 10,
    factors: { speed: Math.round((speed - 1) * 100), climate: Math.round((climate - 1) * 100), style: Math.round((style - 1) * 100) },
  };
}

export const rangeKm = (v: Vehicle, socPct: number, kwh100 = wltpKwh100(v)) => Math.max(0, Math.round(((v.batteryKwh * socPct) / 100 / kwh100) * 100));

/* -------------------------------------------------------------- finder */

export type FinderMode = 'nearest' | 'fastest' | 'cheapest' | 'best';

export interface Candidate {
  station: Station;
  compat: Compat;
  km: number;
  minutes: number;
  /** true once the road distance comes from the router */
  road: boolean;
  arrivalSoc: number;
  reachable: boolean;
  chargeMinutes?: number;
  chargeCost?: number;
  score: number;
  why: string[];
}

const WEIGHT: Record<CompatLevel, number> = { compatible: 1, limited: 0.8, conditional: 0.5, unknown: 0.3, incompatible: 0 };
export const SAFETY_RESERVE = 10;

/**
 * Ranks stations for the selected car. Incompatible stations are never recommended; a station is
 * reachable only if the car arrives with at least the safety reserve (10 %) on an estimated distance.
 */
export function findChargers(v: Vehicle, socPct: number, here: LatLon, stations: Station[], mode: FinderMode, limit = 8, prices: Prices = DEFAULT_PRICES, road?: Map<string, { km: number; minutes: number }>): Candidate[] {
  const per100 = wltpKwh100(v) * 1.1;
  const list: Candidate[] = [];
  for (const s of stations) {
    const straight = haversineKm(here, s);
    if (straight > 200) continue;
    const compat = compatibility(v, s);
    if (compat.level === 'incompatible') continue;
    const r = road?.get(s.id);
    const km = r ? r.km : Math.round(straight * ROAD_FACTOR * 10) / 10;
    const minutes = r ? r.minutes : Math.round((km / 45) * 60);
    const arrivalSoc = Math.round(socPct - ((km * per100) / 100 / v.batteryKwh) * 100);
    const reachable = arrivalSoc >= SAFETY_RESERVE;
    const est = compat.kw ? estimateCharge(v, compat.kw, compat.dc, Math.max(0, arrivalSoc), 80, prices, s.pricePerKwh) : undefined;
    const kw = compat.kw ?? 0;
    const score = WEIGHT[compat.level] * (compat.kw ? 1 : 0.7) * 40 + (Math.min(kw, 150) / 150) * 35 + Math.max(0, 25 - km);
    list.push({ station: s, compat, km, minutes, road: !!r, arrivalSoc, reachable, chargeMinutes: est?.minutes, chargeCost: est?.cost, score, why: [] });
  }
  const sorters: Record<FinderMode, (a: Candidate, b: Candidate) => number> = {
    nearest: (a, b) => a.km - b.km,
    fastest: (a, b) => (b.compat.kw ?? 0) - (a.compat.kw ?? 0) || a.km - b.km,
    cheapest: (a, b) => (a.station.pricePerKwh ?? Infinity) - (b.station.pricePerKwh ?? Infinity) || a.km - b.km,
    best: (a, b) => b.score - a.score,
  };
  let pool = list.filter((c) => c.reachable && (mode !== 'fastest' || c.compat.level !== 'unknown'));
  if (mode === 'cheapest') pool = pool.filter((c) => c.station.pricePerKwh !== undefined);
  pool.sort(sorters[mode]);
  return pool.slice(0, limit).map((c) => ({ ...c, why: explain(c, mode) }));
}

function explain(c: Candidate, mode: FinderMode) {
  const w: string[] = [];
  const dist = `${c.km} km${c.road ? ' by road' : ' (estimate)'}`;
  if (mode === 'nearest') w.push(`Closest option your car can use: ${dist}.`);
  if (mode === 'fastest') w.push(c.compat.kw ? `Highest usable power in reach: about ${c.compat.kw} kW.` : 'Power unknown, ranked after stations with known power.');
  if (mode === 'cheapest') w.push(`Lowest mapped price in reach: ₪${c.station.pricePerKwh}/kWh.`);
  if (mode === 'best') w.push(`Best balance of compatibility, power (${c.compat.kw ?? '?'} kW) and distance (${dist}).`);
  w.push(`Arrival at about ${c.arrivalSoc}% (WLTP-based, +10%).`);
  if (c.compat.level === 'conditional') w.push('Check access before you go.');
  if (c.compat.level === 'limited') w.push('The station limits your car’s charging power.');
  w.push('Availability unknown.');
  return w;
}

/** Road distance and time for a few stations from the OSRM table service (fair use). */
export async function roadDistances(here: LatLon, stations: Station[], signal?: AbortSignal) {
  const map = new Map<string, { km: number; minutes: number }>();
  if (!stations.length) return map;
  const coords = [here, ...stations].map((p) => `${p.lon},${p.lat}`).join(';');
  const res = await fetch(`https://router.project-osrm.org/table/v1/driving/${coords}?sources=0&annotations=distance,duration`, { signal });
  if (!res.ok) throw new Error(String(res.status));
  const j = await res.json();
  stations.forEach((s, i) => {
    const d = j.distances?.[0]?.[i + 1];
    const t = j.durations?.[0]?.[i + 1];
    if (typeof d === 'number' && typeof t === 'number') map.set(s.id, { km: Math.round(d / 100) / 10, minutes: Math.round(t / 60) });
  });
  return map;
}
