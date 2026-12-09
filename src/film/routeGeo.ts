/** Geometry helpers for the film's route (pure): cumulative distance, slicing, a point at a distance. */
import { haversineKm } from '../lib/core';

export type LonLat = [number, number];

export function cumulative(coords: LonLat[]) {
  const d = [0];
  for (let i = 1; i < coords.length; i++) d.push(d[i - 1]! + haversineKm({ lon: coords[i - 1]![0], lat: coords[i - 1]![1] }, { lon: coords[i]![0], lat: coords[i]![1] }));
  return d;
}

/** Coordinates from the start up to `f` (0..1) of the line's length, with an interpolated end point. */
export function sliceTo(coords: LonLat[], cum: number[], f: number): LonLat[] {
  const total = cum[cum.length - 1]!;
  const target = Math.max(0, Math.min(1, f)) * total;
  const out: LonLat[] = [coords[0]!];
  for (let i = 1; i < coords.length; i++) {
    if (cum[i]! <= target) {
      out.push(coords[i]!);
      continue;
    }
    const k = (target - cum[i - 1]!) / (cum[i]! - cum[i - 1]! || 1);
    const a = coords[i - 1]!;
    const b = coords[i]!;
    out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    break;
  }
  return out;
}

/** Coordinates between fractions a and b of the line. */
export const pointAt = (coords: LonLat[], cum: number[], f: number): LonLat => {
  const s = sliceTo(coords, cum, f);
  return s[s.length - 1]!;
};

export function between(coords: LonLat[], cum: number[], a: number, b: number): LonLat[] {
  const total = cum[cum.length - 1]!;
  const lo = Math.min(a, b) * total;
  const hi = Math.max(a, b) * total;
  const out: LonLat[] = [pointAt(coords, cum, Math.min(a, b))];
  for (let i = 0; i < coords.length; i++) if (cum[i]! > lo && cum[i]! < hi) out.push(coords[i]!);
  out.push(pointAt(coords, cum, Math.max(a, b)));
  return out;
}

export function bounds(coords: LonLat[]): [LonLat, LonLat] {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const [x, y] of coords) {
    w = Math.min(w, x);
    e = Math.max(e, x);
    s = Math.min(s, y);
    n = Math.max(n, y);
  }
  return [[w, s], [e, n]];
}
