import type { Station } from './osm';
import type { Vehicle } from '../data/vehicles';
import { wltpKwh100 } from '../data/vehicles';
import { compatibility, consumption, estimateCharge, haversineKm, ROAD_FACTOR, type Conditions, type LatLon, type Prices } from './core';

export interface RouteGeometry {
  /** [lon, lat] points along the road */
  coords: [number, number][];
  km: number;
  minutes: number;
  source: 'router' | 'estimate';
}

/** OSRM public demo router (fair use); falls back to a straight line × road factor. */
export async function fetchRoute(a: LatLon, b: LatLon, signal?: AbortSignal): Promise<RouteGeometry> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=simplified&geometries=geojson`;
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(String(res.status));
    const j = await res.json();
    const r = j.routes?.[0];
    if (!r) throw new Error('no route');
    return { coords: r.geometry.coordinates, km: Math.round(r.distance / 100) / 10, minutes: Math.round(r.duration / 60), source: 'router' };
  } catch {
    return straightRoute(a, b);
  }
}

export function straightRoute(a: LatLon, b: LatLon): RouteGeometry {
  const km = Math.round(haversineKm(a, b) * ROAD_FACTOR * 10) / 10;
  const steps = 40;
  const coords: [number, number][] = Array.from({ length: steps + 1 }, (_, i) => [a.lon + ((b.lon - a.lon) * i) / steps, a.lat + ((b.lat - a.lat) * i) / steps]);
  return { coords, km, minutes: Math.round((km / 80) * 60), source: 'estimate' };
}

export interface Stop {
  station: Station;
  atKm: number;
  arriveSoc: number;
  leaveSoc: number;
  minutes: number;
  cost: number;
  kw: number;
}

export interface Plan {
  ok: boolean;
  /** battery level along the trip, for the chart */
  profile: { km: number; soc: number }[];
  elevationKwh: number;
  km: number;
  driveMinutes: number;
  kwh100: number;
  energyKwh: number;
  stops: Stop[];
  arrivalSoc: number;
  chargeMinutes: number;
  cost: number;
  notes: string[];
}

/** Stations within `maxOffKm` of the route, with their distance along it. */
export function stationsAlong(route: RouteGeometry, stations: Station[], maxOffKm = 4) {
  const cum: number[] = [0];
  for (let i = 1; i < route.coords.length; i++) {
    const [lo0, la0] = route.coords[i - 1]!;
    const [lo1, la1] = route.coords[i]!;
    cum.push(cum[i - 1]! + haversineKm({ lat: la0, lon: lo0 }, { lat: la1, lon: lo1 }));
  }
  const scale = cum[cum.length - 1]! > 0 ? route.km / cum[cum.length - 1]! : 1;
  const out: { station: Station; atKm: number }[] = [];
  for (const s of stations) {
    let bestD = Infinity;
    let at = 0;
    for (let i = 0; i < route.coords.length; i++) {
      const [lo, la] = route.coords[i]!;
      const d = haversineKm(s, { lat: la, lon: lo });
      if (d < bestD) {
        bestD = d;
        at = cum[i]!;
      }
    }
    if (bestD <= maxOffKm) out.push({ station: s, atKm: at * scale });
  }
  return out.sort((x, y) => x.atKm - y.atKm);
}

/**
 * Greedy plan: drive until the next leg would break the reserve, stop at the farthest compatible
 * DC station still reachable, charge to what the rest needs (at most 80%). Never guarantees a trip.
 */
/** Assumed mass for the elevation term (car + occupants), kg. */
export const ASSUMED_MASS_KG = 2100;

/** Net energy for a change of altitude: uphill costs m·g·Δh / 90 % efficiency, downhill recovers about 60 %. */
export function elevationKwh(deltaM: number) {
  const e = (ASSUMED_MASS_KG * 9.81 * Math.abs(deltaM)) / 3.6e6;
  return Math.round((deltaM >= 0 ? e / 0.9 : -e * 0.6) * 10) / 10;
}

export function planTrip(v: Vehicle, route: RouteGeometry, stations: Station[], startSoc: number, arrivalMin: number, cond: Conditions, prices: Prices, reserve = 10, deltaElevationM = 0): Plan {
  const base = consumption(wltpKwh100(v), cond).kwh100;
  const elevKwh = elevationKwh(deltaElevationM);
  const kwh100 = Math.round((base + (route.km > 0 ? (elevKwh / route.km) * 100 : 0)) * 10) / 10;
  const pctPerKm = kwh100 / 100 / v.batteryKwh * 100;
  const notes: string[] = [];
  if (deltaElevationM) notes.push(`Altitude change ${deltaElevationM > 0 ? '+' : ''}${deltaElevationM} m between the two cities: ${elevKwh > 0 ? '+' : ''}${elevKwh} kWh (assumed ${ASSUMED_MASS_KG} kg, ${deltaElevationM > 0 ? '90% efficiency' : '~60% recovered by regeneration'}).`);
  const profile: { km: number; soc: number }[] = [{ km: 0, soc: startSoc }];
  const along = stationsAlong(route, stations)
    .map((x) => ({ ...x, compat: compatibility(v, x.station) }))
    .filter((x) => x.compat.dc && x.compat.level !== 'incompatible');
  const stops: Stop[] = [];
  let pos = 0;
  let soc = startSoc;
  let guard = 0;
  while (guard++ < 12) {
    const needToEnd = (route.km - pos) * pctPerKm;
    if (soc - needToEnd >= arrivalMin) break;
    const reachKm = pos + Math.max(0, (soc - reserve) / pctPerKm);
    const options = along.filter((x) => x.atKm > pos + 1 && x.atKm <= reachKm);
    if (!options.length) {
      notes.push('No known compatible fast charger is in reach on this route with these settings. The trip cannot be planned safely.');
      profile.push({ km: Math.round(Math.min(route.km, reachKm)), soc: reserve });
      return { ok: false, profile, elevationKwh: elevKwh, km: route.km, driveMinutes: route.minutes, kwh100, energyKwh: Math.round((route.km * kwh100) / 10) / 10, stops, arrivalSoc: Math.round(soc - needToEnd), chargeMinutes: sum(stops, 'minutes'), cost: sum(stops, 'cost'), notes };
    }
    const pick = options.reduce((a, b) => (b.atKm > a.atKm || (b.atKm === a.atKm && (b.compat.kw ?? 0) > (a.compat.kw ?? 0)) ? b : a));
    const arrive = soc - (pick.atKm - pos) * pctPerKm;
    const restNeed = (route.km - pick.atKm) * pctPerKm + arrivalMin + 5;
    const leave = Math.min(80, Math.max(arrive + 10, restNeed));
    const kw = pick.compat.kw ?? 50;
    const est = estimateCharge(v, kw, true, arrive, leave, prices, pick.station.pricePerKwh);
    stops.push({ station: pick.station, atKm: Math.round(pick.atKm), arriveSoc: Math.round(arrive), leaveSoc: Math.round(leave), minutes: est.minutes, cost: est.cost, kw });
    profile.push({ km: Math.round(pick.atKm), soc: Math.round(arrive) }, { km: Math.round(pick.atKm), soc: Math.round(leave) });
    if (!pick.compat.kw) notes.push(`Power of ${pick.station.name} is not mapped; 50 kW assumed.`);
    pos = pick.atKm;
    soc = leave;
  }
  const arrivalSoc = Math.round(soc - (route.km - pos) * pctPerKm);
  profile.push({ km: Math.round(route.km), soc: arrivalSoc });
  if (route.source === 'estimate') notes.push('Road distance estimated from a straight line (router unavailable).');
  notes.push(deltaElevationM ? 'Hills along the way, wind and traffic are not modelled (only the net altitude change). Keep a margin and follow the car’s own estimate.' : 'Elevation, wind and traffic are not modelled. Keep a margin and follow the car’s own estimate.');
  return { ok: arrivalSoc >= arrivalMin, profile, elevationKwh: elevKwh, km: route.km, driveMinutes: route.minutes, kwh100, energyKwh: Math.round((route.km * kwh100) / 10) / 10, stops, arrivalSoc, chargeMinutes: sum(stops, 'minutes'), cost: Math.round(sum(stops, 'cost') * 10) / 10, notes };
}

const sum = (xs: Stop[], k: 'minutes' | 'cost') => xs.reduce((a, x) => a + x[k], 0);
