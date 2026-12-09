/**
 * The film's script as data: ten scenes laid out along the scroll, and every value the
 * 3D stage and the overlays need, as pure functions of the scroll progress p ∈ [0, 1].
 * Scrolling back plays everything backwards because nothing here depends on time.
 */
export type Vec3 = [number, number, number];

export const SCENES = [
  { id: 'intro', weight: 1.7 },
  { id: 'design', weight: 2.6 },
  { id: 'xray', weight: 2.2 },
  { id: 'explode', weight: 2.6 },
  { id: 'battery', weight: 2.6 },
  { id: 'reassembly', weight: 1.7 },
  { id: 'motion', weight: 2.6 },
  { id: 'routing', weight: 2.8 },
  { id: 'powerup', weight: 3.0 },
  { id: 'never', weight: 2.0 },
] as const;

export type SceneId = (typeof SCENES)[number]['id'];
export const TOTAL_WEIGHT = SCENES.reduce((s, x) => s + x.weight, 0);

const STARTS = SCENES.reduce<number[]>((acc, _s, i) => {
  acc.push(i === 0 ? 0 : acc[i - 1]! + SCENES[i - 1]!.weight / TOTAL_WEIGHT);
  return acc;
}, []);

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeIn = (t: number) => t * t * t;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Global progress of a point inside a scene. */
export function at(scene: SceneId, local: number): number {
  const i = SCENES.findIndex((s) => s.id === scene);
  return STARTS[i]! + (clamp(local) * SCENES[i]!.weight) / TOTAL_WEIGHT;
}

export function sceneAt(p: number): { index: number; id: SceneId; local: number } {
  const x = clamp(p);
  let i = SCENES.length - 1;
  while (i > 0 && STARTS[i]! > x) i--;
  const len = SCENES[i]!.weight / TOTAL_WEIGHT;
  return { index: i, id: SCENES[i]!.id, local: clamp((x - STARTS[i]!) / len) };
}

/** 0 before a, 1 after b, smooth in between (a and b are [scene, local] marks). */
export function ramp(p: number, a: [SceneId, number], b: [SceneId, number], ease = smooth) {
  const pa = at(...a);
  const pb = at(...b);
  return ease(clamp((p - pa) / (pb - pa)));
}

/** Rises over [a, b], holds, falls over [c, d]. */
export function window4(p: number, a: [SceneId, number], b: [SceneId, number], c: [SceneId, number], d: [SceneId, number]) {
  return ramp(p, a, b) * (1 - ramp(p, c, d));
}

/* ------------------------------------------------------------------ camera */

interface CamKey {
  at: [SceneId, number];
  pos: Vec3;
  target: Vec3;
  fov: number;
  /** where the car sits in the frame, as a fraction of the screen (+x right, +y down), to leave room for the text */
  shift?: [number, number];
  /** how much a portrait screen may pull the camera back (0 = keep the close-up, 1 = full) */
  fit?: number;
}

/** Car: front towards +z, its left side towards +x, wheels on y = 0, centre near (0, 0.55, 0.2). */
export const CAMERA: CamKey[] = [
  { at: ['intro', 0], pos: [2.1, 0.66, 5.0], target: [0.5, 0.6, 2.05], fov: 19, shift: [0.04, -0.02] },
  { at: ['intro', 0.55], pos: [2.7, 0.72, 5.3], target: [0.25, 0.55, 1.0], fov: 27, shift: [0.1, -0.12] },
  { at: ['intro', 1], pos: [4.9, 1.1, 5.4], target: [0, 0.5, 0.25], fov: 30, shift: [0.08, -0.06] },
  // the wind tunnel: the camera holds the profile (slowly closing in) while the wind rises
  { at: ['design', 0.22], pos: [6.9, 0.88, 0.55], target: [0, 0.5, 0.2], fov: 28, shift: [0.12, 0.1] },
  { at: ['design', 0.6], pos: [6.3, 0.8, 0.45], target: [0, 0.5, 0.2], fov: 28, shift: [0.12, 0.1] },
  { at: ['design', 0.82], pos: [2.7, 0.62, 3.35], target: [0.95, 0.4, 1.45], fov: 28, shift: [0.04, -0.04], fit: 0.6 },
  { at: ['design', 1], pos: [3.4, 2.2, 5.2], target: [0, 0.45, 0.35], fov: 30, shift: [0.08, 0.06] },
  { at: ['xray', 0.18], pos: [7.0, 1.55, 0.35], target: [0, 0.5, 0.2], fov: 30, shift: [0.1, 0.1] },
  { at: ['xray', 0.78], pos: [7.0, 1.6, 0.25], target: [0, 0.5, 0.15], fov: 30, shift: [0.06, 0.06] },
  { at: ['xray', 1], pos: [5.8, 3.2, 4.9], target: [0, 0.45, 0.1], fov: 32, shift: [0.08, 0.08] },
  { at: ['explode', 0.38], pos: [8.2, 4.4, 8.6], target: [0, 1.15, 0], fov: 36, shift: [0.1, 0.08] },
  { at: ['explode', 0.62], pos: [10.2, 3.2, 0.6], target: [0, 1.1, 0], fov: 36, shift: [0.12, 0.05] },
  { at: ['explode', 0.84], pos: [2.4, 3.6, 9.2], target: [0, 1.0, 0.2], fov: 34, shift: [0.04, 0.02] },
  { at: ['explode', 1], pos: [0.9, 2.5, 4.9], target: [0, 0.45, 0.6], fov: 32, shift: [0.04, 0], fit: 0.5 },
  { at: ['battery', 0.3], pos: [0.45, 1.6, 2.7], target: [0.0, 0.17, 0.3], fov: 30, shift: [0.06, 0.02], fit: 0.35 },
  { at: ['battery', 0.58], pos: [0.74, 0.52, 1.3], target: [0.0, 0.19, 0.5], fov: 30, shift: [0.04, -0.04], fit: 0.15 },
  { at: ['battery', 0.98], pos: [4.4, 2.6, 4.4], target: [0, 0.35, 0.1], fov: 32, shift: [0.04, -0.06], fit: 0.7 },
  { at: ['reassembly', 0.6], pos: [5.4, 1.7, 5.4], target: [0, 0.5, 0.2], fov: 30, shift: [0.08, -0.08] },
  { at: ['reassembly', 1], pos: [3.7, 0.55, 5.7], target: [0.1, 0.5, 0.4], fov: 28, shift: [0.08, -0.06] },
  { at: ['motion', 0.28], pos: [3.0, 0.5, 5.6], target: [0.1, 0.55, 0.6], fov: 30, shift: [0.1, 0.06] },
  { at: ['motion', 0.52], pos: [5.2, 0.62, 0.4], target: [0, 0.5, 0.05], fov: 28, shift: [0.06, 0.02], fit: 0.3 },
  { at: ['motion', 0.76], pos: [-1.7, 1.3, -7.2], target: [0, 0.6, 0], fov: 28, shift: [0.02, 0], fit: 0.4 },
  { at: ['motion', 1], pos: [0, 5.2, -6.0], target: [0, 0.4, 1.2], fov: 34 },
  { at: ['routing', 0.25], pos: [0.01, 15, 0.6], target: [0, 0, 0.5], fov: 34 },
  { at: ['powerup', 0.02], pos: [0.01, 15, 0.6], target: [0, 0, 0.5], fov: 34 },
  { at: ['powerup', 0.22], pos: [7.2, 3.2, 8.0], target: [0.4, 0.6, 0], fov: 32, shift: [0.1, 0.08] },
  { at: ['powerup', 0.46], pos: [3.1, 1.12, 0.1], target: [1.0, 0.76, -1.0], fov: 30, shift: [0.12, 0.08], fit: 0.4 },
  { at: ['powerup', 0.72], pos: [3.4, 2.9, 3.6], target: [0.3, 0.25, -0.4], fov: 30, shift: [0.04, -0.06], fit: 0.7 },
  { at: ['powerup', 1], pos: [6.4, 2.0, 5.6], target: [0.3, 0.6, 0], fov: 32, shift: [0.04, -0.04] },
  { at: ['never', 0.55], pos: [4.6, 1.1, 7.0], target: [0, 0.6, 4.0], fov: 30, shift: [0.08, -0.1] },
  { at: ['never', 1], pos: [0.4, 2.4, 10.5], target: [0, 0.8, 18], fov: 30, shift: [0, -0.04] },
];

const CAM_P = CAMERA.map((k) => at(...k.at));

const catmull = (p0: number, p1: number, p2: number, p3: number, t: number) => {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
};
const catV = (a: Vec3, b: Vec3, c: Vec3, d: Vec3, t: number): Vec3 => [catmull(a[0], b[0], c[0], d[0], t), catmull(a[1], b[1], c[1], d[1], t), catmull(a[2], b[2], c[2], d[2], t)];

/** Camera along a Catmull-Rom spline through the keys, eased between keys. */
export interface Shot {
  pos: Vec3;
  target: Vec3;
  fov: number;
  shift: [number, number];
  fit: number;
}

const shotOf = (k: CamKey): Shot => ({ pos: k.pos, target: k.target, fov: k.fov, shift: k.shift ?? [0, 0], fit: k.fit ?? 1 });

export function camera(p: number): Shot {
  const n = CAMERA.length;
  if (p <= CAM_P[0]!) return shotOf(CAMERA[0]!);
  if (p >= CAM_P[n - 1]!) return shotOf(CAMERA[n - 1]!);
  let i = 0;
  while (i < n - 2 && CAM_P[i + 1]! <= p) i++;
  const t = smooth(clamp((p - CAM_P[i]!) / (CAM_P[i + 1]! - CAM_P[i]!)));
  const k0 = CAMERA[Math.max(0, i - 1)]!;
  const k1 = CAMERA[i]!;
  const k2 = CAMERA[i + 1]!;
  const k3 = CAMERA[Math.min(n - 1, i + 2)]!;
  const a = shotOf(k1);
  const b = shotOf(k2);
  return {
    pos: catV(k0.pos, k1.pos, k2.pos, k3.pos, t),
    target: catV(k0.target, k1.target, k2.target, k3.target, t),
    fov: mix(a.fov, b.fov, t),
    shift: [mix(a.shift[0], b.shift[0], t), mix(a.shift[1], b.shift[1], t)],
    fit: mix(a.fit, b.fit, t),
  };
}

/* ------------------------------------------------------------------- state */

export interface FilmState {
  scene: SceneId;
  local: number;
  cam: Shot;
  /** 0 = lights off, 1 = full */
  headlights: number;
  /** studio lights coming up at the opening (1 = full) */
  reveal: number;
  /** environment weights */
  studio: number;
  road: number;
  hub: number;
  /** wind-tunnel streamlines */
  airflow: number;
  /** wind tunnel on screen (streaks, the giant figure, the wind readout), 0..1 */
  tunnel: number;
  /** wind speed in the tunnel, km/h (rises with the scroll, then holds) */
  wind: number;
  /** 0 = the giant figure shows the wind speed, 1 = it shows the measured drag coefficient */
  measure: number;
  /** x-ray scan: z position of the laser plane (body behind it is solid, in front of it see-through); null = no scan */
  scanZ: number;
  laser: number;
  explode: number;
  /** extra height for the body and cabin while the camera looks at the battery */
  lift: number;
  /** battery pack cover lifted */
  packOpen: number;
  cellsGlow: number;
  /** energy flowing from the pack to the motors / from the charger to the pack */
  driveFlow: number;
  chargeFlow: number;
  /** vehicle speed, km/h, and position along the road (car moves in z at the hub) */
  speed: number;
  carZ: number;
  steer: number;
  /** battery shown on screen, % */
  soc: number;
  portOpen: number;
  plug: number;
  map: number;
  /** fraction of the route drawn on the map */
  mapRoute: number;
  hud: number;
  dashboard: number;
  /** coolant loop highlighted (anatomy page) */
  thermal?: number;
  /** overall fade to black (scene cuts) */
  black: number;
}

/** X-ray scan plane runs from just in front of the nose to just behind the tail. */
export const SCAN_FRONT = 2.65;
export const SCAN_REAR = -2.2;

export function filmState(p: number, socAt: (p: number) => number = defaultSoc): FilmState {
  const { id, local } = sceneAt(p);
  const r = (a: [SceneId, number], b: [SceneId, number], e = smooth) => ramp(p, a, b, e);

  // x-ray: first pass (xray scene), cleared during reassembly, second pass while charging
  const scan1 = r(['xray', 0.1], ['xray', 0.72], (t) => t);
  // the laser sweeps back as the parts start to separate: every piece shows its real material again
  const unscan = r(['explode', 0.02], ['explode', 0.34], (t) => t);
  const scan2 = r(['powerup', 0.52], ['powerup', 0.62], (t) => t);
  const unscan2 = r(['powerup', 0.9], ['powerup', 0.99], (t) => t);
  let scan = scan1 * (1 - unscan);
  if (p >= at('powerup', 0)) scan = scan2 * (1 - unscan2);
  const scanZ = SCAN_FRONT + (SCAN_REAR - SCAN_FRONT) * scan;
  const laser = Math.max(
    window4(p, ['xray', 0.06], ['xray', 0.12], ['xray', 0.7], ['xray', 0.76]),
    window4(p, ['explode', 0.0], ['explode', 0.03], ['explode', 0.32], ['explode', 0.36]),
    window4(p, ['powerup', 0.5], ['powerup', 0.53], ['powerup', 0.6], ['powerup', 0.63]),
    window4(p, ['powerup', 0.88], ['powerup', 0.9], ['powerup', 0.97], ['powerup', 0.99]),
  );

  // driving: accelerate in "motion", cruise through "routing", brake into the hub, leave in "never"
  const accel = r(['motion', 0.06], ['motion', 0.32]);
  const brake = r(['powerup', 0.04], ['powerup', 0.3], easeOut);
  const leave = r(['never', 0.12], ['never', 0.9], easeIn);
  let speed = 0;
  if (p < at('powerup', 0)) speed = 110 * accel;
  else if (p < at('never', 0)) speed = 110 * (1 - brake);
  else speed = 120 * leave;
  const arrive = r(['powerup', 0.02], ['powerup', 0.32], easeOut);
  let carZ = 0;
  if (p >= at('powerup', 0) && p < at('never', 0)) carZ = -38 * (1 - arrive);
  if (p >= at('never', 0)) carZ = 34 * leave;

  const plugIn = r(['powerup', 0.42], ['powerup', 0.52]);
  const plugOut = r(['never', 0.0], ['never', 0.1]);

  return {
    scene: id,
    local,
    cam: camera(p),
    headlights: Math.max(r(['intro', 0.08], ['intro', 0.42]), 0),
    reveal: 0.22 + 0.78 * r(['intro', 0.12], ['intro', 0.62]),
    studio: 1 - r(['reassembly', 0.82], ['motion', 0.12]),
    road: r(['reassembly', 0.82], ['motion', 0.12]) * (1 - r(['routing', 0.95], ['routing', 0.99])) + r(['never', 0.3], ['never', 0.34]),
    hub: r(['routing', 0.95], ['routing', 0.99]) * (1 - r(['never', 0.3], ['never', 0.34])),
    airflow: window4(p, ['design', 0.12], ['design', 0.24], ['design', 0.6], ['design', 0.72]),
    tunnel: window4(p, ['design', 0.2], ['design', 0.28], ['design', 0.64], ['design', 0.72]),
    wind: 30 + 290 * r(['design', 0.26], ['design', 0.5], (t) => t),
    measure: r(['design', 0.5], ['design', 0.56]),
    scanZ,
    laser,
    explode: r(['explode', 0.04], ['explode', 0.6]) * (1 - r(['reassembly', 0.0], ['reassembly', 0.62])),
    lift: r(['battery', 0.0], ['battery', 0.22]) * (1 - r(['battery', 0.9], ['reassembly', 0.3])),
    packOpen: r(['battery', 0.08], ['battery', 0.32]) * (1 - r(['reassembly', 0.0], ['reassembly', 0.2])),
    cellsGlow: window4(p, ['battery', 0.3], ['battery', 0.45], ['battery', 0.9], ['reassembly', 0.15]),
    driveFlow: window4(p, ['battery', 0.55], ['battery', 0.68], ['battery', 0.95], ['reassembly', 0.15]),
    chargeFlow: window4(p, ['powerup', 0.56], ['powerup', 0.64], ['powerup', 0.9], ['powerup', 0.96]),
    speed,
    carZ,
    steer: 0,
    soc: socAt(p),
    portOpen: r(['powerup', 0.33], ['powerup', 0.42]) * (1 - r(['never', 0.08], ['never', 0.16])),
    plug: plugIn * (1 - plugOut),
    map: window4(p, ['routing', 0.16], ['routing', 0.28], ['routing', 0.94], ['powerup', 0.06]),
    mapRoute: r(['routing', 0.22], ['routing', 0.62]),
    hud: window4(p, ['motion', 0.2], ['motion', 0.3], ['routing', 0.12], ['routing', 0.2]),
    dashboard: r(['never', 0.5], ['never', 0.78]),
    // a cut through black from the hub back to the open road, then the picture dims under the dashboard
    black: Math.max(window4(p, ['never', 0.2], ['never', 0.3], ['never', 0.34], ['never', 0.44]), r(['never', 0.82], ['never', 0.98]) * 0.75),
  };
}

/** Battery shown on screen: studio demo level, then the trip (falls), then the charge (rises). */
export function socCurve(start: number, alert: number, arrival: number, full: number) {
  return (p: number) => {
    if (p < at('motion', 0)) return 72;
    if (p < at('routing', 0)) return mix(start, alert + 2, ramp(p, ['motion', 0.2], ['motion', 1], (t) => t));
    if (p < at('powerup', 0)) return mix(alert + 2, alert, ramp(p, ['routing', 0], ['routing', 0.3], (t) => t)) - (alert - arrival) * ramp(p, ['routing', 0.62], ['routing', 0.94], (t) => t);
    if (p < at('never', 0)) return mix(arrival, full, ramp(p, ['powerup', 0.6], ['powerup', 0.92], (t) => t));
    return full;
  };
}

const defaultSoc = socCurve(38, 22, 12, 80);
