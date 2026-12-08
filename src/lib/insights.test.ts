import { describe, expect, it } from 'vitest';
import { quickTrip, recommendVehicles, socBand } from './insights';
import { VEHICLES, vehicleById } from '../data/vehicles';
import { cityById } from '../data/places';

const modelY = vehicleById('tesla-model-y-rwd-2022')!;

describe('vehicle recommendations', () => {
  it('returns one version per model, best first, with reasons built from catalogue figures', () => {
    const picks = recommendVehicles({ dailyKm: 60, trips: 'monthly', homeCharging: true });
    expect(picks).toHaveLength(3);
    expect(new Set(picks.map((p) => p.vehicle.modelId)).size).toBe(3);
    expect(picks[0]!.score).toBeGreaterThanOrEqual(picks[1]!.score);
    for (const p of picks) {
      expect(p.reasons.some((r) => r.includes(`${p.vehicle.dc1080Min} min`))).toBe(true);
      expect(VEHICLES).toContain(p.vehicle);
    }
  });

  it('favours fast DC charging when there is no home charger', () => {
    const home = recommendVehicles({ dailyKm: 40, trips: 'rare', homeCharging: true }, VEHICLES, 20);
    const street = recommendVehicles({ dailyKm: 40, trips: 'rare', homeCharging: false }, VEHICLES, 20);
    const avgDc = (ps: typeof home) => ps.slice(0, 3).reduce((a, p) => a + p.vehicle.dc1080Min, 0) / 3;
    expect(avgDc(street)).toBeLessThanOrEqual(avgDc(home));
    expect(street[0]!.reasons.join(' ')).toContain('Without a home charger');
  });

  it('is deterministic', () => {
    const n = { dailyKm: 120, trips: 'weekly' as const, homeCharging: false };
    expect(recommendVehicles(n).map((p) => p.vehicle.id)).toEqual(recommendVehicles(n).map((p) => p.vehicle.id));
  });
});

describe('quick trip check', () => {
  it('estimates Jerusalem → Eilat and flags when the reserve is not kept', () => {
    const jlm = cityById('jerusalem')!;
    const eilat = cityById('eilat')!;
    const full = quickTrip(modelY, 100, jlm, eilat);
    expect(full.km).toBeGreaterThan(300);
    expect(full.km).toBeLessThan(400);
    const low = quickTrip(modelY, 40, jlm, eilat);
    expect(low.ok).toBe(false);
    expect(low.arrivalSoc).toBeLessThan(full.arrivalSoc);
  });

  it('a short trip keeps the reserve', () => {
    const r = quickTrip(modelY, 60, cityById('tel-aviv')!, cityById('herzliya')!);
    expect(r.ok).toBe(true);
    expect(r.km).toBeLessThan(25);
  });

  it('colours the battery by level', () => {
    expect(socBand(10)).toBe('low');
    expect(socBand(30)).toBe('mid');
    expect(socBand(80)).toBe('good');
  });
});
