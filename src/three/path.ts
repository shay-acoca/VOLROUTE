/** Camera and scene keyframes for the 3D car, sampled by scroll progress. Pure, no three.js. */
export type Vec3 = [number, number, number];
export type Flow = 'none' | 'drive' | 'regen' | 'charge';

export interface Key {
  cam: Vec3;
  target: Vec3;
  /** 0 = painted body, 1 = see-through body showing the platform. */
  xray: number;
  /** 0 = charge port closed, 1 = open and lit. */
  port: number;
  flow: Flow;
}

export interface Frame extends Omit<Key, 'flow'> {
  flow: Flow;
  /** Index of the nearest keyframe (for captions). */
  step: number;
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixV = (a: Vec3, b: Vec3, t: number): Vec3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/**
 * Progress 0..1 across the keyframes. Each keyframe holds for a short plateau so captions can be read,
 * then eases to the next one. `snap` (reduced motion) jumps to the nearest keyframe without in-betweens.
 */
export function sample(keys: Key[], progress: number, snap = false): Frame {
  if (!keys.length) throw new Error('no keyframes');
  const n = keys.length - 1;
  const x = clamp(progress) * n;
  const step = Math.round(x);
  if (snap || n === 0) {
    const k = keys[step]!;
    return { ...k, step };
  }
  const i = Math.min(n - 1, Math.floor(x));
  const local = x - i;
  // Hold 20% at each end of the segment, ease in between.
  const t = smooth(clamp((local - 0.2) / 0.6));
  const a = keys[i]!;
  const b = keys[i + 1]!;
  if (t === 0) return { ...a, step };
  if (t === 1) return { ...b, step };
  return {
    cam: mixV(a.cam, b.cam, t),
    target: mixV(a.target, b.target, t),
    xray: mix(a.xray, b.xray, t),
    port: mix(a.port, b.port, t),
    flow: t < 0.5 ? a.flow : b.flow,
    step,
  };
}

/** Scroll progress of a tall section whose stage is sticky: 0 when its top reaches the viewport top, 1 at its end. */
export function sectionProgress(top: number, height: number, viewport: number): number {
  const travel = height - viewport;
  if (travel <= 0) return 0;
  return clamp(-top / travel);
}

/** The home page tour: front, profile, rear, charge port, platform, motors. */
export const TOUR: Key[] = [
  { cam: [5.6, 1.6, 4.5], target: [0.2, 0.5, 0], xray: 0, port: 0, flow: 'none' },
  { cam: [0.1, 1.3, 7.8], target: [0, 0.5, 0], xray: 0, port: 0, flow: 'none' },
  { cam: [-5.4, 2.0, 3.9], target: [-0.3, 0.55, 0], xray: 0, port: 0, flow: 'none' },
  { cam: [-5.7, 1.9, -4.7], target: [-1.2, 0.55, -0.4], xray: 0, port: 1, flow: 'charge' },
  { cam: [3.4, 8.2, 5.6], target: [-0.2, -0.3, 0], xray: 1, port: 0, flow: 'none' },
  { cam: [5.0, 1.1, -3.9], target: [0, 0.3, 0], xray: 1, port: 0, flow: 'drive' },
];

/** Camera framing for each system on the anatomy page. */
export const PART_VIEWS: Record<string, { cam: Vec3; target: Vec3; flow: Flow }> = {
  battery: { cam: [3.2, 5.4, 4.4], target: [0, 0.3, 0], flow: 'none' },
  motor: { cam: [4.8, 1.3, 3.4], target: [0.9, 0.4, 0], flow: 'drive' },
  charging: { cam: [-4.7, 1.9, -4.1], target: [-1.6, 0.7, -0.6], flow: 'charge' },
  thermal: { cam: [0.4, 3.2, 6.2], target: [0, 0.45, 0], flow: 'none' },
  regen: { cam: [-4.6, 1.2, 3.6], target: [-0.9, 0.4, 0], flow: 'regen' },
  cockpit: { cam: [3.8, 3.7, 3.2], target: [0.3, 0.9, 0], flow: 'none' },
  none: { cam: [5.2, 2.4, 5.0], target: [0, 0.6, 0], flow: 'none' },
};
