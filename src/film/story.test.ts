import { describe, expect, it } from 'vitest';
import { DEMO_CAR, ROUTE, scenario, STATION } from './story';
import { cumulative, sliceTo, pointAt, between, type LonLat } from './routeGeo';
import { SAFETY_RESERVE } from '../lib/core';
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
