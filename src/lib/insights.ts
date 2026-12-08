import { VEHICLES, wltpKwh100, type Vehicle } from '../data/vehicles';
import { haversineKm, rangeKm, ROAD_FACTOR, SAFETY_RESERVE, type LatLon } from './core';

/** What a driver tells us about how they use a car. */
export interface Needs {
  /** typical distance per day, km */
  dailyKm: number;
  /** how often they drive long trips (Tel Aviv → Eilat and similar) */
  trips: 'rare' | 'monthly' | 'weekly';
  /** a charger where the car sleeps */
  homeCharging: boolean;
}

export interface Pick {
  vehicle: Vehicle;
  score: number;
  reasons: string[];
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** typical home wallbox in Israel: 11 kW three-phase at most */
const HOME_KW = 11;

/**
 * Ranks catalogue versions for a driver's needs. It only uses catalogue figures
 * (WLTP range and consumption, AC power, DC 10→80 % time), so every reason it
 * gives can be checked on the vehicle page. One version per model is kept.
 */
export function recommendVehicles(n: Needs, list: Vehicle[] = VEHICLES, limit = 3): Pick[] {
  const daily = Math.max(5, n.dailyKm);
  const tripWeight = { rare: 0.2, monthly: 0.6, weekly: 1 }[n.trips];
  const scored = list.map((v) => {
    const between = rangeKm(v, 60); // 20 % → 80 %, the window most drivers use
    const days = between / daily;
    const dailyScore = clamp01(days / (n.homeCharging ? 2 : 5));
    const dcScore = clamp01(25 / v.dc1080Min);
    const tripScore = (clamp01(rangeKm(v, 80) / 500) + dcScore) / 2;
    const effScore = clamp01(15 / wltpKwh100(v));
    const homeKw = Math.min(v.acKw, HOME_KW);
    const score =
      50 * dailyScore +
      30 * tripWeight * tripScore +
      (n.homeCharging ? 10 * clamp01(homeKw / HOME_KW) : 20 * dcScore) +
      10 * effScore;

    const reasons = [
      `${between} km between 20 % and 80 % (WLTP-based): about ${Math.floor(days)} day${Math.floor(days) === 1 ? '' : 's'} of your ${daily} km.`,
    ];
    if (n.homeCharging) {
      const hours = (daily * wltpKwh100(v)) / 100 / (homeKw * 0.9);
      reasons.push(`Your daily ${daily} km come back in about ${hours < 1 ? `${Math.max(10, Math.round(hours * 60))} min` : `${Math.round(hours * 10) / 10} h`} at ${homeKw} kW at home.`);
    } else {
      reasons.push(`Without a home charger, fast public charging matters: 10→80 % in ${v.dc1080Min} min (up to ${v.dcKw} kW DC).`);
    }
    if (n.trips !== 'rare') reasons.push(`For long trips: ${rangeKm(v, 80)} km from 80 % and ${v.dc1080Min} min for 10→80 % on DC.`);
    reasons.push(`${wltpKwh100(v)} kWh/100 km (WLTP), which sets your cost per km.`);
    return { vehicle: v, score: Math.round(score), reasons };
  });

  const best = new Map<string, Pick>();
  for (const p of scored) {
    const cur = best.get(p.vehicle.modelId);
    if (!cur || p.score > cur.score) best.set(p.vehicle.modelId, p);
  }
  return [...best.values()].sort((a, b) => b.score - a.score || a.vehicle.id.localeCompare(b.vehicle.id)).slice(0, limit);
}

export interface TripCheck {
  /** estimated road distance (straight line × road factor), km */
  km: number;
  /** energy needed, kWh (WLTP-based consumption + 10 %, as the charger finder) */
  kwh: number;
  arrivalSoc: number;
  /** arrives with at least the safety reserve */
  ok: boolean;
}

/** First answer to "can I get there?", before the full route plan. */
export function quickTrip(v: Vehicle, socPct: number, a: LatLon, b: LatLon): TripCheck {
  const km = Math.round(haversineKm(a, b) * ROAD_FACTOR);
  const kwh = Math.round(((km * wltpKwh100(v) * 1.1) / 100) * 10) / 10;
  const arrivalSoc = Math.round(socPct - (kwh / v.batteryKwh) * 100);
  return { km, kwh, arrivalSoc, ok: arrivalSoc >= SAFETY_RESERVE };
}

/** Battery colour band used by every gauge. */
export const socBand = (soc: number): 'low' | 'mid' | 'good' => (soc < 20 ? 'low' : soc < 40 ? 'mid' : 'good');
