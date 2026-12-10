import { describe, expect, it } from 'vitest';
import { DEMO_CAR, ROUTE, scenario, STATION } from './story';
import { cumulative, sliceTo, pointAt, between, type LonLat } from './routeGeo';
import { SAFETY_RESERVE } from '../lib/core';
import { addEnergyWh, batteryPowerKw, BRAKE_KMH_PER_S, DRIVE } from './drive';
import stations from '../../public/data/stations.json';

describe('film story', () => {
  const s = scenario();

  it('uses the real OSRM road distance and a road geometry that matches it', () => {
    expect(s.legA).toBeCloseTo(131.2, 1);
    const cum = cumulative(ROUTE.a.c as LonLat[]);
    const drawn = cum[cum.length - 1]!;
    // the thinned geometry is a little shorter than the full road, never longer
    expect(drawn).toBeLessThanOrEqual(s.legA * 1.01);
    expect(drawn).toBeGreaterThan(s.legA * 0.9);
  });

  it('stops at a charger that exists in the station data with the same sockets', () => {
    const osm = (stations as { stations: { id: string; lat: number; lon: number; sockets: { type: string; kw?: number }[] }[] }).stations.find((x) => x.id === STATION.id);
    expect(osm).toBeDefined();
    expect(osm!.lat).toBeCloseTo(STATION.lat, 4);
    expect(osm!.sockets).toEqual([{ type: 'ccs2', count: 4, kw: 180 }]);
  });

  it('explains the stop with the app’s own rules', () => {
    expect(s.compat.level).toBe('compatible');
    expect(s.kw).toBe(180);
    expect(s.needsStop).toBe(true);
    expect(s.directSoc).toBeLessThan(SAFETY_RESERVE);
    expect(s.arrivalSoc).toBeGreaterThanOrEqual(SAFETY_RESERVE);
    expect(s.charge.minutes).toBeGreaterThan(10);
    expect(s.charge.minutes).toBeLessThan(60);
  });

  it('keeps the demo car internally consistent', () => {
    expect(DEMO_CAR.layout).toBe('218s5p');
    expect(218 * 5).toBe(DEMO_CAR.cells);
    expect(Math.round(218 * 3.6)).toBe(DEMO_CAR.nominalV);
    expect(Math.round((DEMO_CAR.usableKwh / DEMO_CAR.wltpKm) * 1000) / 10).toBeLessThan(DEMO_CAR.highwayKwh100);
  });
});

describe('route geometry', () => {
  const line: LonLat[] = [[0, 0], [0, 1], [0, 2]];
  const cum = cumulative(line);
  it('slices and samples along the length', () => {
    expect(sliceTo(line, cum, 0.5).at(-1)).toEqual([0, 1]);
    expect(pointAt(line, cum, 0.25)[1]).toBeCloseTo(0.5, 6);
    const mid = between(line, cum, 0.25, 0.75);
    expect(mid[0]![1]).toBeCloseTo(0.5, 6);
    expect(mid.at(-1)![1]).toBeCloseTo(1.5, 6);
    expect(sliceTo(line, cum, 1).length).toBe(3);
  });
});

describe('launch demo power', () => {
  it('draws power to accelerate, recovers some when braking, and stays within the drive limits', () => {
    expect(batteryPowerKw(0, 9.6)).toBe(0); // standing still: no power yet
    const accel = batteryPowerKw(60, 9.6);
    expect(accel).toBeGreaterThan(300);
    expect(accel).toBeLessThanOrEqual(DRIVE.maxDriveKw);
    const cruise = batteryPowerKw(100, 0);
    expect(cruise).toBeGreaterThan(5);
    expect(cruise).toBeLessThan(30); // a steady 100 km/h costs tens of kW, not hundreds
    const brake = batteryPowerKw(100, -9.7);
    expect(brake).toBeLessThan(0);
    expect(brake).toBeGreaterThanOrEqual(-DRIVE.maxRegenKw);
  });

  it('recovers less energy on braking than the acceleration used', () => {
    const dt = 0.01;
    let used = 0;
    let v = 0;
    while (v < 100) {
      const a = 9.6; // m/s²
      used = addEnergyWh(used, batteryPowerKw(v, a), dt);
      v += a * 3.6 * dt;
    }
    let back = 0;
    while (v > 0) {
      back = addEnergyWh(back, batteryPowerKw(v, -BRAKE_KMH_PER_S / 3.6), dt);
      v -= BRAKE_KMH_PER_S * dt;
    }
    expect(used).toBeGreaterThan(200); // ½mv² of 2.15 t at 100 km/h is ≈ 230 Wh before losses
    expect(used).toBeLessThan(400);
    expect(back).toBeLessThan(0);
    expect(-back).toBeLessThan(used);
  });
});
