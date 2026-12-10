/**
 * The numbers the film shows, computed rather than typed in.
 *
 * - The car is the VOLTROUTE GT, a concept used only in the film: every figure about it is
 *   DEMO DATA and is labelled as such on screen.
 * - The trip is a real road route (OSRM, OpenStreetMap) from Tel Aviv to Rosh Pina, and the
 *   charging stop is a real station mapped on OpenStreetMap (Afcon EV, Karmiel, 4 × CCS2 180 kW).
 * - Charge time and energy use the same estimators as the app (src/lib/core.ts).
 */
import route from './data/route.json';
import { compatibility, estimateCharge, DEFAULT_PRICES, SAFETY_RESERVE } from '../lib/core';
import type { Vehicle } from '../data/vehicles';
import type { Station } from '../lib/osm';

/** Demo specification of the film car. Not a real vehicle. */
export const DEMO_CAR = {
  name: 'VOLTROUTE GT',
  /** gross / usable energy, kWh */
  grossKwh: 102,
  usableKwh: 98,
  /** cylindrical cells, format 4680 (46 mm × 80 mm) */
  cells: 1090,
  layout: '218s5p',
  /** nominal pack voltage: 218 cells in series × 3.6 V */
  nominalV: 785,
  motors: 2,
  powerKw: 580,
  dcPeakKw: 300,
  acKw: 22,
  wltpKm: 600,
  /** highway consumption used for the trip, kWh/100 km */
  highwayKwh100: 18.5,
  dragCd: 0.24,
  /** kerb weight with driver, kg; frontal area, m² */
  massKg: 2150,
  frontalM2: 2.2,
  zeroTo100: 2.9,
  /** 10 → 80 % on a 300 kW+ charger */
  dc1080Min: 18,
} as const;

/** The demo car expressed as a catalogue vehicle, so the app's estimators can be used as-is. */
export const DEMO_VEHICLE: Vehicle = {
  id: 'voltroute-gt-demo',
  modelId: 'voltroute-gt',
  brand: 'VOLTROUTE',
  model: 'GT',
  version: 'Concept (demo data)',
  period: 'Film only',
  year: 2026,
  batteryKwh: DEMO_CAR.usableKwh,
  wltpKm: DEMO_CAR.wltpKm,
  ratedWhKm: 165,
  acKw: DEMO_CAR.acKw,
  dcKw: DEMO_CAR.dcPeakKw,
  dc1080Min: DEMO_CAR.dc1080Min,
  dcConnector: 'ccs2',
  chemistry: 'NMC',
  evdb: '',
  checked: '',
};

export const ROUTE = route;

/** The OSM record of the charging stop (same fields as public/data/stations.json). */
export const STATION: Station = {
  id: route.station.osmId,
  name: route.station.name,
  operator: route.station.operator,
  lat: route.station.lat,
  lon: route.station.lon,
  sockets: [{ type: 'ccs2', count: 4, kw: 180 }],
  capacity: 6,
  hours: '24/7',
  fee: 'yes',
  access: 'yes',
};

const kmOf = (m: number) => Math.round(m / 100) / 10;
const soc = (kwh: number) => (kwh / DEMO_CAR.usableKwh) * 100;
const used = (km: number) => (km * DEMO_CAR.highwayKwh100) / 100;

/** The moment VOLTROUTE AI steps in: this far along the first leg (fraction of its road distance). */
export const ALERT_AT = 0.56;
/** Battery when leaving Tel Aviv (demo). */
export const START_SOC = 38;

export function scenario() {
  const legA = kmOf(route.a.d);
  const legB = kmOf(route.b.d);
  const alertKm = Math.round(legA * ALERT_AT);
  const toStation = Math.round((legA - alertKm) * 10) / 10;
  const alertSoc = Math.round(START_SOC - soc(used(alertKm)));
  const arrivalSoc = Math.round(alertSoc - soc(used(toStation)));
  /** what would be left at Rosh Pina without stopping */
  const directSoc = Math.round(alertSoc - soc(used(toStation + legB)));
  const compat = compatibility(DEMO_VEHICLE, STATION);
  const kw = compat.kw ?? 0;
  const charge = estimateCharge(DEMO_VEHICLE, kw, compat.dc, arrivalSoc, 80, DEFAULT_PRICES);
  const minutesToStation = Math.round(((route.a.t / 60) * (1 - ALERT_AT)));
  return {
    legA,
    legB,
    alertKm,
    alertSoc,
    toStation,
    minutesToStation,
    arrivalSoc,
    directSoc,
    needsStop: directSoc < SAFETY_RESERVE,
    compat,
    kw,
    charge,
    totalKm: Math.round((legA + legB) * 10) / 10,
    totalMinutes: Math.round((route.a.t + route.b.t) / 60),
  };
}

export type Scenario = ReturnType<typeof scenario>;
