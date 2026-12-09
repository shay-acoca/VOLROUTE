import { describe, expect, it } from 'vitest';
import { at, camera, filmState, sceneAt, SCENES, socCurve, SCAN_FRONT, SCAN_REAR } from './timeline';

const samples = (n = 2000) => Array.from({ length: n + 1 }, (_, i) => i / n);

describe('film timeline', () => {
  it('lays the ten scenes end to end over the scroll', () => {
    expect(SCENES).toHaveLength(10);
    expect(at('intro', 0)).toBe(0);
    expect(at('never', 1)).toBeCloseTo(1, 10);
    for (const s of SCENES) expect(sceneAt(at(s.id, 0.5)).id).toBe(s.id);
  });

  it('never produces NaN and keeps every weight in [0, 1]', () => {
    for (const p of samples()) {
      const s = filmState(p);
      for (const [k, v] of Object.entries(s)) if (typeof v === 'number') expect(Number.isFinite(v), `${k} at ${p}`).toBe(true);
      for (const k of ['headlights', 'reveal', 'studio', 'road', 'hub', 'explode', 'packOpen', 'map', 'hud', 'plug', 'portOpen'] as const) {
        expect(s[k]).toBeGreaterThanOrEqual(0);
        expect(s[k]).toBeLessThanOrEqual(1.0001);
      }
      expect(s.cam.pos.every(Number.isFinite) && s.cam.target.every(Number.isFinite)).toBe(true);
    }
  });

  it('moves the camera continuously (no jump between two scroll steps)', () => {
    let prev = camera(0).pos;
    for (const p of samples(4000)) {
      const c = camera(p).pos;
      const d = Math.hypot(c[0] - prev[0], c[1] - prev[1], c[2] - prev[2]);
      expect(d, `camera jump at ${p}`).toBeLessThan(0.35);
      prev = c;
    }
  });

  it('is a pure function of the scroll: scrolling back gives the same frame', () => {
    const p = at('battery', 0.4);
    expect(filmState(p)).toEqual(filmState(p));
    filmState(at('never', 0.9));
    expect(filmState(p)).toEqual(filmState(at('battery', 0.4)));
  });

  it('follows the script: x-ray, exploded view, reassembly, road, map, charge', () => {
    expect(filmState(at('intro', 0)).headlights).toBe(0);
    expect(filmState(at('design', 0.5)).headlights).toBe(1);
    expect(filmState(at('xray', 0.05)).scanZ).toBeCloseTo(SCAN_FRONT);
    expect(filmState(at('xray', 0.8)).scanZ).toBeCloseTo(SCAN_REAR);
    expect(filmState(at('explode', 0.7)).explode).toBe(1);
    expect(filmState(at('battery', 0.5)).packOpen).toBe(1);
    expect(filmState(at('motion', 0)).explode).toBe(0);
    expect(filmState(at('motion', 0.5)).road).toBe(1);
    expect(filmState(at('motion', 0.5)).speed).toBe(110);
    expect(filmState(at('routing', 0.6)).map).toBe(1);
    expect(filmState(at('powerup', 0.5)).speed).toBe(0);
    expect(filmState(at('powerup', 0.5)).carZ).toBeCloseTo(0, 6);
    expect(filmState(at('powerup', 0.55)).plug).toBe(1);
    expect(filmState(at('never', 0.9)).dashboard).toBe(1);
  });

  it('runs the wind tunnel inside the design scene: the wind rises, then the coefficient is measured', () => {
    expect(filmState(at('intro', 0.5)).tunnel).toBe(0);
    expect(filmState(at('xray', 0.2)).tunnel).toBe(0);
    expect(filmState(at('design', 0.4)).tunnel).toBe(1);
    let last = 0;
    for (let k = 0; k <= 40; k++) {
      const w = filmState(at('design', k / 40)).wind;
      expect(w).toBeGreaterThanOrEqual(last);
      expect(w).toBeGreaterThanOrEqual(30);
      expect(w).toBeLessThanOrEqual(320);
      last = w;
    }
    expect(filmState(at('design', 0.3)).measure).toBe(0);
    expect(filmState(at('design', 0.6)).measure).toBe(1);
  });

  it('shows the battery falling on the road and rising while charging', () => {
    const soc = socCurve(38, 22, 12, 80);
    expect(soc(at('motion', 0.1))).toBe(38);
    expect(soc(at('routing', 0.4))).toBeCloseTo(22, 5);
    expect(soc(at('powerup', 0.4))).toBe(12);
    expect(soc(at('powerup', 0.95))).toBe(80);
    let last = Infinity;
    for (let t = 0.2; t <= 1; t += 0.05) {
      const v = soc(at('motion', t));
      expect(v).toBeLessThanOrEqual(last);
      last = v;
    }
  });
});
