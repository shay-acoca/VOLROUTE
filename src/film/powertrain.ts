/**
 * The electric platform under the body, built in code at real scale: a 4680-cell battery pack
 * (≈1 090 cells, 218s5p — demo specification), two drive units (motor, reduction gear, inverter),
 * double-wishbone suspension, aluminium chassis rails, the cooling loop and the orange
 * high-voltage cabling. Everything sits in the car's frame (front +z, left +x, ground y = 0).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { flowMaterial } from './shaders';
import { WHEELS } from './car';

export type PartId = 'battery' | 'motor' | 'charging' | 'thermal' | 'regen' | 'cockpit';

const M = {
  cast: new THREE.MeshStandardMaterial({ color: '#8f959c', metalness: 1, roughness: 0.48 }),
  brushed: new THREE.MeshStandardMaterial({ color: '#c3c8ce', metalness: 1, roughness: 0.3 }),
  dark: new THREE.MeshStandardMaterial({ color: '#25282c', metalness: 0.8, roughness: 0.42 }),
  steel: new THREE.MeshStandardMaterial({ color: '#5d636a', metalness: 1, roughness: 0.35 }),
  copper: new THREE.MeshStandardMaterial({ color: '#c46a3a', metalness: 1, roughness: 0.28 }),
  hv: new THREE.MeshStandardMaterial({ color: '#ff6a13', roughness: 0.5, metalness: 0 }),
  wrap: new THREE.MeshPhysicalMaterial({ color: '#1d2c47', roughness: 0.38, clearcoat: 0.3, clearcoatRoughness: 0.35 }),
  tin: new THREE.MeshStandardMaterial({ color: '#b9ad97', metalness: 1, roughness: 0.3 }),
  nickel: new THREE.MeshStandardMaterial({ color: '#a9adb2', metalness: 1, roughness: 0.42 }),
  pcb: new THREE.MeshStandardMaterial({ color: '#0d4a2f', roughness: 0.55 }),
  chip: new THREE.MeshStandardMaterial({ color: '#0b0c0e', roughness: 0.4 }),
  coolPlate: new THREE.MeshStandardMaterial({ color: '#2c5fa8', metalness: 0.9, roughness: 0.35 }),
  spring: new THREE.MeshPhysicalMaterial({ color: '#2a63ff', metalness: 0.3, roughness: 0.35, clearcoat: 1 }),
  chrome: new THREE.MeshStandardMaterial({ color: '#d6dade', metalness: 1, roughness: 0.12 }),
  rubber: new THREE.MeshStandardMaterial({ color: '#0d0d0e', roughness: 0.92 }),
  pipe: new THREE.MeshStandardMaterial({ color: '#a3abb4', metalness: 1, roughness: 0.32 }),
  laminate: new THREE.MeshStandardMaterial({ color: '#3b4047', metalness: 1, roughness: 0.4 }),
};

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function tag<T extends THREE.Object3D>(o: T, part: PartId): T {
  o.traverse((c) => (c.userData.part = part));
  return o;
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, pos?: THREE.Vector3, rot?: [number, number, number]) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.copy(pos);
  if (rot) m.rotation.set(...rot);
  return m;
}

/** Cylinder between two points (used for arms, shafts). */
function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material, seg = 12) {
  const len = a.distanceTo(b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

/** Coil spring as a helix tube between two points. */
function spring(a: THREE.Vector3, b: THREE.Vector3, coilR: number, wireR: number, turns: number) {
  const len = a.distanceTo(b);
  class Helix extends THREE.Curve<THREE.Vector3> {
    constructor() {
      super();
    }
    getPoint(t: number, out = new THREE.Vector3()) {
      const ang = t * turns * Math.PI * 2;
      return out.set(Math.cos(ang) * coilR, t * len, Math.sin(ang) * coilR);
    }
  }
  const m = new THREE.Mesh(new THREE.TubeGeometry(new Helix(), turns * 24, wireR, 8, false), M.spring);
  m.position.copy(a);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

/** CV-joint boot: a bellows made by revolving a wavy profile. */
function boot(r0: number, r1: number, len: number) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    pts.push(new THREE.Vector2(r0 + (r1 - r0) * t + Math.sin(t * Math.PI * 8) * 0.004, t * len));
  }
  return new THREE.LatheGeometry(pts, 24);
}

/* ---------------------------------------------------------------- battery */

export const PACK = { x: 0.62, zf: 1.0, zr: -0.92, y0: 0.105, cellY: 0.125, cellH: 0.08, lidY: 0.224 };
const COLS = 26;
const ROWS = 42;
const ROWS_PER_MODULE = 7;
const PITCH_X = 0.047;
const PITCH_Z = 0.0407;
const GAP = 0.034;

function buildPack() {
  const g = new THREE.Group();
  g.name = 'Battery pack';
  const w = PACK.x * 2 + 0.1;
  const len = PACK.zf - PACK.zr + 0.08;
  const cz = (PACK.zf + PACK.zr) / 2;
  // tray
  g.add(mesh(new RoundedBoxGeometry(w, 0.012, len, 2, 0.005), M.brushed, V(0, PACK.y0 + 0.006, cz)));
  g.add(mesh(new THREE.BoxGeometry(w - 0.06, 0.004, len - 0.06), M.coolPlate, V(0, PACK.y0 + 0.014, cz)));
  for (const s of [-1, 1]) g.add(mesh(new RoundedBoxGeometry(0.03, 0.115, len, 2, 0.006), M.brushed, V(s * (w / 2 - 0.015), PACK.y0 + 0.058, cz)));
  for (const z of [PACK.zf + 0.025, PACK.zr - 0.025]) g.add(mesh(new RoundedBoxGeometry(w, 0.115, 0.03, 2, 0.006), M.brushed, V(0, PACK.y0 + 0.058, z)));
  // flange bolts
  const bolt = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.006, 0.006, 0.008, 10), M.steel, 64);
  let k = 0;
  const mtx = new THREE.Matrix4();
  for (let i = 0; i < 14; i++) {
    const z = PACK.zr - 0.02 + (i / 13) * (len - 0.04);
    for (const s of [-1, 1]) bolt.setMatrixAt(k++, mtx.makeTranslation(s * (w / 2 - 0.015), PACK.y0 + 0.118, z));
  }
  bolt.count = k;
  g.add(bolt);

  // cells (hex packing), module cross-members between groups of rows
  const cellGeo = new THREE.CylinderGeometry(0.023, 0.023, PACK.cellH, 20, 1);
  const cells = new THREE.InstancedMesh(cellGeo, [M.wrap, M.nickel, M.nickel], COLS * ROWS);
  const glowGeo = new THREE.CircleGeometry(0.011, 16).rotateX(-Math.PI / 2);
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const glows = new THREE.InstancedMesh(glowGeo, glowMat, COLS * ROWS);
  const cellPos: { x: number; z: number; row: number }[] = [];
  const x0 = -((COLS - 1) * PITCH_X) / 2 - PITCH_X / 4;
  let z = PACK.zf - 0.03;
  let i = 0;
  for (let r = 0; r < ROWS; r++) {
    if (r > 0 && r % ROWS_PER_MODULE === 0) {
      g.add(mesh(new RoundedBoxGeometry(w - 0.06, 0.1, 0.026, 2, 0.004), M.cast, V(0, PACK.y0 + 0.062, z - GAP / 2 + PITCH_Z / 2)));
      z -= GAP;
    }
    for (let c = 0; c < COLS; c++) {
      const x = x0 + c * PITCH_X + (r % 2 ? PITCH_X / 2 : 0);
      cells.setMatrixAt(i, mtx.makeTranslation(x, PACK.cellY + PACK.cellH / 2, z));
      glows.setMatrixAt(i, mtx.makeTranslation(x, PACK.cellY + PACK.cellH + 0.0022, z));
      glows.setColorAt(i, new THREE.Color(0, 0, 0));
      cellPos.push({ x, z, row: r });
      i++;
    }
    z -= PITCH_Z;
  }
  g.add(cells, glows);
  // busbars over every row
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(COLS * PITCH_X, 0.0014, 0.0055), M.tin, ROWS);
  cellPos.filter((_, j) => j % COLS === 0).forEach((p, r) => bars.setMatrixAt(r, mtx.makeTranslation(0, PACK.cellY + PACK.cellH + 0.0012, p.z)));
  g.add(bars);

  // battery management board, junction boxes, coolant ports
  const bms = new THREE.Group();
  bms.add(mesh(new THREE.BoxGeometry(0.26, 0.006, 0.1), M.pcb));
  const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.006, 0.022), M.chip, 8);
  for (let c = 0; c < 8; c++) chips.setMatrixAt(c, mtx.makeTranslation(-0.1 + (c % 4) * 0.066, 0.005, c < 4 ? -0.022 : 0.024));
  bms.add(chips);
  bms.position.set(-0.32, PACK.lidY + 0.01, PACK.zf + 0.06);
  g.add(bms);
  const junction = (zz: number, xx: number) => {
    const j = new THREE.Group();
    j.add(mesh(new RoundedBoxGeometry(0.3, 0.07, 0.1, 2, 0.012), M.dark));
    for (const s of [-1, 1]) j.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 16), M.hv, V(s * 0.09, 0.01, Math.sign(zz) * 0.06), [Math.PI / 2, 0, 0]));
    j.position.set(xx, PACK.y0 + 0.09, zz);
    return j;
  };
  g.add(junction(PACK.zf + 0.08, 0), junction(PACK.zr - 0.08, 0));
  for (const [xx, col] of [[0.42, '#2f7bff'], [-0.42, '#ff7a3d']] as const) {
    const port = mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.06, 16), new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 }), V(xx, PACK.y0 + 0.06, PACK.zf + 0.06), [Math.PI / 2, 0, 0]);
    g.add(port);
  }

  // lid with stiffening ribs, lifted in the battery scene
  const lid = new THREE.Group();
  lid.add(mesh(new RoundedBoxGeometry(w, 0.01, len, 2, 0.004), M.brushed));
  for (let r = 0; r < 6; r++) lid.add(mesh(new THREE.BoxGeometry(w - 0.1, 0.006, 0.02), M.cast, V(0, 0.008, PACK.zf - cz - 0.15 - r * ((len - 0.3) / 5))));
  lid.position.set(0, PACK.lidY, cz);
  g.add(lid);

  tag(g, 'battery');
  return { group: g, cells, glows, cellPos, lid, lidBase: lid.position.clone() };
}

/* ------------------------------------------------------------ drive units */

function driveUnit(zAxle: number, front: boolean) {
  const g = new THREE.Group();
  g.name = front ? 'Front drive unit' : 'Rear drive unit';
  const cy = 0.34;
  const cut = new THREE.Plane(V(0, -1, 0), 10);
  const housing = M.cast.clone();
  housing.clippingPlanes = [cut];
  housing.side = THREE.DoubleSide;
  const caps = M.dark.clone();
  caps.clippingPlanes = [cut];
  // stator housing with cooling ribs, axis along x
  g.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.3, 56, 1, true), housing, V(-0.06, cy, 0), [0, 0, Math.PI / 2]));
  for (let r = 0; r < 9; r++) g.add(mesh(new THREE.TorusGeometry(0.133, 0.006, 8, 56), housing, V(-0.19 + r * 0.032, cy, 0), [0, Math.PI / 2, 0]));
  for (const x of [-0.21, 0.09]) g.add(mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.018, 48), caps, V(x, cy, 0), [0, 0, Math.PI / 2]));
  // internals: laminated stator, copper hairpins, rotor and shaft
  const stator = new THREE.LatheGeometry([new THREE.Vector2(0.072, 0), new THREE.Vector2(0.118, 0), new THREE.Vector2(0.118, 0.24), new THREE.Vector2(0.072, 0.24)], 48);
  stator.translate(0, -0.12, 0);
  g.add(mesh(stator, M.laminate, V(-0.06, cy, 0), [0, 0, Math.PI / 2]));
  const pins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.011, 0.008), M.copper, 48);
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    q.setFromAxisAngle(V(1, 0, 0), a);
    mtx.compose(V(-0.06, cy + Math.cos(a) * 0.094, Math.sin(a) * 0.094), q, V(1, 1, 1));
    pins.setMatrixAt(i, mtx);
  }
  g.add(pins);
  const rotor = new THREE.Group();
  rotor.add(mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.23, 40), M.steel, undefined, [0, 0, Math.PI / 2]));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    rotor.add(mesh(new THREE.BoxGeometry(0.232, 0.01, 0.03), M.chrome, V(0, Math.cos(a) * 0.062, Math.sin(a) * 0.062), [a, 0, 0]));
  }
  rotor.add(mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.5, 16), M.chrome, undefined, [0, 0, Math.PI / 2]));
  rotor.position.set(-0.06, cy, 0);
  g.add(rotor);
  // reduction gear housing and output flanges
  g.add(mesh(new RoundedBoxGeometry(0.16, 0.3, 0.27, 3, 0.05), housing, V(0.17, cy - 0.03, 0.02 * (front ? 1 : -1))));
  for (const x of [-0.25, 0.26]) g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 20), M.steel, V(x, cy, 0), [0, 0, Math.PI / 2]));
  // inverter on top: finned lid, two HV inputs facing the pack
  const inv = new THREE.Group();
  inv.add(mesh(new RoundedBoxGeometry(0.36, 0.07, 0.24, 3, 0.014), M.dark));
  const fins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.33, 0.022, 0.004), M.cast, 12);
  for (let i = 0; i < 12; i++) fins.setMatrixAt(i, mtx.makeTranslation(0, 0.045, -0.1 + i * 0.018));
  inv.add(fins);
  const dir = front ? -1 : 1;
  for (const s of [-1, 1]) inv.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.05, 16), M.hv, V(s * 0.09, 0, dir * 0.13), [Math.PI / 2, 0, 0]));
  inv.position.set(0, cy + 0.17, 0);
  g.add(inv);
  g.position.set(0, 0, zAxle);
  tag(g, 'motor');
  return { group: g, rotor, cut, inverter: inv, cy };
}

/** Half shaft with its two CV boots, from the gearbox to the hub. */
function halfShaft(a: THREE.Vector3, b: THREE.Vector3) {
  const g = new THREE.Group();
  g.add(rod(a, b, 0.017, M.steel));
  const dir = b.clone().sub(a).normalize();
  for (const [p, flip] of [[a, false], [b, true]] as const) {
    const bt = new THREE.Mesh(boot(0.045, 0.024, 0.09), M.rubber);
    bt.position.copy(p).addScaledVector(dir, flip ? -0.11 : 0.02);
    bt.quaternion.setFromUnitVectors(V(0, 1, 0), flip ? dir.clone().negate() : dir);
    g.add(bt);
  }
  return g;
}

/* ------------------------------------------------------------- suspension */

function corner(hub: THREE.Vector3) {
  const s = Math.sign(hub.x);
  const z = hub.z;
  const g = new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(0.05, 0.28, 0.12, 2, 0.015), M.cast, V(s * 0.82, 0.38, z)));
  // lower and upper wishbones (A-arms)
  for (const dz of [0.19, -0.19]) g.add(rod(V(s * 0.8, 0.22, z), V(s * 0.36, 0.2, z + dz), 0.014, M.dark));
  for (const dz of [0.14, -0.14]) g.add(rod(V(s * 0.79, 0.55, z), V(s * 0.46, 0.58, z + dz), 0.012, M.dark));
  // coilover: damper body, piston rod, spring
  const a = V(s * 0.66, 0.24, z);
  const b = V(s * 0.52, 0.76, z);
  const dir = b.clone().sub(a).normalize();
  g.add(rod(a, a.clone().addScaledVector(dir, 0.3), 0.024, M.chrome));
  g.add(rod(a.clone().addScaledVector(dir, 0.28), b, 0.009, M.chrome));
  g.add(spring(a.clone().addScaledVector(dir, 0.08), b.clone().addScaledVector(dir, -0.04), 0.046, 0.0075, 7));
  const seat = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.012, 24), M.dark, b.clone().addScaledVector(dir, -0.04));
  seat.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
  g.add(seat);
  return g;
}

/* ---------------------------------------------------------------- chassis */

function chassis() {
  const g = new THREE.Group();
  g.name = 'Chassis';
  const rail = new THREE.Shape();
  rail.moveTo(-0.035, -0.05);
  rail.lineTo(0.035, -0.05);
  rail.lineTo(0.035, 0.05);
  rail.lineTo(-0.035, 0.05);
  rail.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-0.025, -0.04);
  hole.lineTo(0.025, -0.04);
  hole.lineTo(0.025, 0.04);
  hole.lineTo(-0.025, 0.04);
  hole.closePath();
  rail.holes.push(hole);
  // rails end inside the bumpers (the body runs from z = -1.94 to 2.42)
  const railGeo = new THREE.ExtrudeGeometry(rail, { depth: 3.85, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 });
  railGeo.translate(0, 0, -1.78);
  for (const s of [-1, 1]) g.add(mesh(railGeo, M.brushed, V(s * 0.71, 0.17, 0)));
  g.add(mesh(new RoundedBoxGeometry(1.52, 0.09, 0.08, 2, 0.02), M.brushed, V(0, 0.3, 2.17)));
  g.add(mesh(new RoundedBoxGeometry(1.4, 0.09, 0.08, 2, 0.02), M.brushed, V(0, 0.3, -1.76)));
  for (const s of [-1, 1]) {
    g.add(mesh(new RoundedBoxGeometry(0.09, 0.09, 0.16, 2, 0.015), M.cast, V(s * 0.6, 0.3, 2.06)));
    g.add(mesh(new RoundedBoxGeometry(0.09, 0.09, 0.16, 2, 0.015), M.cast, V(s * 0.55, 0.3, -1.66)));
  }
  for (const z of [1.49, -1.31]) {
    for (const dz of [0.2, -0.2]) g.add(rod(V(-0.71, 0.2, z + dz), V(0.71, 0.2, z + dz), 0.022, M.cast));
    for (const s of [-1, 1]) g.add(mesh(new RoundedBoxGeometry(0.12, 0.5, 0.1, 2, 0.02), M.cast, V(s * 0.52, 0.5, z)));
  }
  return g;
}

/* --------------------------------------------------------------- cooling */

function radiator() {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const x = c.getContext('2d')!;
  for (let i = 0; i < 256; i += 3) {
    x.fillStyle = i % 6 ? '#6b737c' : '#2a2e33';
    x.fillRect(i, 0, 2, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  g.add(mesh(new RoundedBoxGeometry(0.95, 0.3, 0.035, 2, 0.008), new THREE.MeshStandardMaterial({ map: tex, metalness: 0.9, roughness: 0.45 })));
  const fans: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const f = new THREE.Group();
    f.add(mesh(new THREE.TorusGeometry(0.12, 0.012, 8, 40), M.dark));
    for (let b = 0; b < 7; b++) f.add(mesh(new THREE.BoxGeometry(0.1, 0.035, 0.004), M.dark, V(Math.cos((b / 7) * Math.PI * 2) * 0.06, Math.sin((b / 7) * Math.PI * 2) * 0.06, 0), [0.4, 0, (b / 7) * Math.PI * 2]));
    f.position.set(s * 0.23, 0, -0.04);
    g.add(f);
    fans.push(f);
  }
  g.position.set(0, 0.33, 2.0);
  tag(g, 'thermal');
  return { group: g, fans };
}

/* --------------------------------------------------------- cables & pipes */

interface Line {
  /** control points as functions of the explode amount */
  points: (e: number) => THREE.Vector3[];
  radius: number;
  solid: THREE.Mesh;
  flow?: THREE.Mesh;
  flowMat?: THREE.ShaderMaterial;
}

function line(group: THREE.Group, points: Line['points'], radius: number, mat: THREE.Material, flowMat: THREE.ShaderMaterial | undefined, part: PartId): Line {
  const solid = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  solid.userData.part = part;
  group.add(solid);
  let flow: THREE.Mesh | undefined;
  if (flowMat) {
    flow = new THREE.Mesh(new THREE.BufferGeometry(), flowMat);
    flow.renderOrder = 4;
    flow.frustumCulled = false;
    group.add(flow);
  }
  return { points, radius, solid, flow, flowMat };
}

function rebuild(l: Line, e: number) {
  const curve = new THREE.CatmullRomCurve3(l.points(e), false, 'centripetal');
  l.solid.geometry.dispose();
  l.solid.geometry = new THREE.TubeGeometry(curve, 48, l.radius, 10, false);
  if (l.flow) {
    l.flow.geometry.dispose();
    l.flow.geometry = new THREE.TubeGeometry(curve, 64, l.radius * 1.35, 8, false);
  }
}

/* ------------------------------------------------------------------ rig */

export interface Powertrain {
  group: THREE.Group;
  update(s: { explode: number; packOpen: number; cellsGlow: number; driveFlow: number; chargeFlow: number; soc: number; cutaway: number; thermal: number }, time: number, dt: number, speedKmh: number): void;
  anchor(name: 'pack' | 'cells' | 'frontMotor' | 'rearMotor' | 'inverter' | 'cooling' | 'suspension' | 'chassis' | 'bms' | 'cables'): THREE.Vector3;
  setPortPosition(p: THREE.Vector3): void;
  dispose(): void;
}

export function buildPowertrain(): Powertrain {
  const group = new THREE.Group();
  group.name = 'Electric platform';
  const pack = buildPack();
  group.add(pack.group);
  const front = driveUnit(WHEELS.fl.z, true);
  const rear = driveUnit(WHEELS.rl.z, false);
  group.add(front.group, rear.group);
  const chassisG = chassis();
  group.add(chassisG);
  const rad = radiator();
  group.add(rad.group);

  // suspension corners and half shafts move out with the wheels in the exploded view
  const corners = (['fl', 'fr', 'rl', 'rr'] as const).map((k) => {
    const g = corner(WHEELS[k]);
    group.add(g);
    return { g, s: Math.sign(WHEELS[k].x), z: WHEELS[k].z };
  });
  const shafts = (['fl', 'fr', 'rl', 'rr'] as const).map((k) => {
    const hub = WHEELS[k];
    const s = Math.sign(hub.x);
    const g = halfShaft(V(s * 0.27, 0.34, hub.z), V(s * 0.8, 0.375, hub.z));
    tag(g, 'motor');
    group.add(g);
    return { g, s, front: k[0] === 'f' };
  });

  const blue = flowMaterial('#5d9bff', { speed: 1.4, density: 7 });
  const green = flowMaterial('#45e39a', { speed: 1.1, density: 8 });
  const cold = flowMaterial('#3d8bff', { speed: 0.5, density: 5, width: 0.3 });
  const warm = flowMaterial('#ff8a3d', { speed: 0.5, density: 5, width: 0.3 });
  const lines: Line[] = [];
  const motorOff = (e: number, f: boolean) => V(0, 0, (f ? 0.42 : -0.42) * e);
  let portPos = V(1.05, 0.8, -0.98);
  for (const f of [true, false]) {
    const zj = f ? PACK.zf + 0.08 : PACK.zr - 0.08;
    const zi = (f ? WHEELS.fl.z : WHEELS.rl.z) + (f ? -0.13 : 0.13);
    for (const s of [-1, 1]) {
      lines.push(line(group, (e) => {
        const m = motorOff(e, f);
        const a = V(s * 0.09, PACK.y0 + 0.1, zj + (f ? 0.04 : -0.04));
        const b = V(s * 0.09, 0.51, zi).add(m);
        return [a, a.clone().add(V(0, 0.03, f ? 0.08 : -0.08)), a.clone().lerp(b, 0.5).add(V(s * 0.04, -0.02, 0)), b.clone().add(V(0, 0, f ? -0.07 : 0.07)), b];
      }, 0.012, M.hv, blue, 'motor'));
    }
  }
  // charge port → pack (rear junction)
  const chargeLine = line(group, () => {
    const p = portPos.clone();
    const j = V(0.16, PACK.y0 + 0.1, PACK.zr - 0.13);
    return [p.clone().add(V(-0.03, 0, 0)), p.clone().add(V(-0.2, -0.08, -0.05)), V(0.62, 0.36, -1.06), V(0.4, 0.2, -1.07), j];
  }, 0.014, M.hv, green, 'charging');
  lines.push(chargeLine);
  // coolant: radiator ↔ pack, pack → motors
  const pipe = (pts: (e: number) => THREE.Vector3[], fm: THREE.ShaderMaterial) => lines.push(line(group, pts, 0.01, M.pipe, fm, 'thermal'));
  pipe(() => [V(0.36, 0.25, 1.96), V(0.5, 0.16, 1.7), V(0.48, 0.15, 1.3), V(0.42, PACK.y0 + 0.06, PACK.zf + 0.1)], cold);
  pipe(() => [V(-0.42, PACK.y0 + 0.06, PACK.zf + 0.1), V(-0.48, 0.15, 1.3), V(-0.5, 0.16, 1.7), V(-0.36, 0.25, 1.96)], warm);
  pipe((e) => [V(0.3, PACK.y0 + 0.05, PACK.zr - 0.03), V(0.32, 0.2, -1.05), V(0.14, 0.26, WHEELS.rl.z + 0.12).add(motorOff(e, false))], cold);
  pipe((e) => [V(0.25, PACK.y0 + 0.05, PACK.zf + 0.03), V(0.28, 0.2, 1.2), V(0.12, 0.26, WHEELS.fl.z - 0.12).add(motorOff(e, true))], cold);
  let lastE = -1;
  const rebuildAll = (e: number) => {
    for (const l of lines) rebuild(l, e);
    lastE = e;
  };
  rebuildAll(0);

  const c = new THREE.Color();
  const anchors = {
    pack: () => V(0.55, PACK.lidY, 0.1),
    cells: () => V(0.1, PACK.cellY + PACK.cellH, 0.4),
    frontMotor: () => V(-0.1, 0.34, WHEELS.fl.z).add(motorOff(lastE, true)),
    rearMotor: () => V(-0.1, 0.34, WHEELS.rl.z).add(motorOff(lastE, false)),
    inverter: () => V(0, 0.55, WHEELS.rl.z).add(motorOff(lastE, false)),
    cooling: () => V(-0.3, 0.33, 2.0),
    suspension: () => V(0.95 * lastE + 0.6, 0.62, WHEELS.fl.z),
    chassis: () => V(-0.71, 0.17, -0.4),
    bms: () => V(-0.32, PACK.lidY, PACK.zf + 0.06),
    cables: () => V(0, 0.4, PACK.zf + 0.2),
  };

  return {
    group,
    update(s, time, dt, speedKmh) {
      const e = s.explode;
      if (Math.abs(e - lastE) > 0.002) rebuildAll(e);
      front.group.position.z = WHEELS.fl.z + 0.42 * e;
      rear.group.position.z = WHEELS.rl.z - 0.42 * e;
      for (const k of corners) k.g.position.x = k.s * 0.55 * e;
      for (const k of shafts) k.g.position.set(k.s * 0.3 * e, 0, (k.front ? 0.42 : -0.42) * e);
      pack.lid.position.set(pack.lidBase.x, pack.lidBase.y + s.packOpen * 0.62, pack.lidBase.z + s.packOpen * 0.18);
      pack.lid.rotation.x = -0.12 * s.packOpen;
      // motor cutaway: the housing opens from the top down to the axis
      for (const u of [front, rear]) {
        u.cut.constant = u.cy + 0.2 - 0.2 * s.cutaway;
        u.inverter.position.y = u.cy + 0.17 + 0.28 * s.cutaway;
        u.rotor.rotation.x += dt * (speedKmh * 0.6 + s.driveFlow * 18);
      }
      for (const f of rad.fans) f.rotation.z += dt * (6 + 20 * s.thermal);
      // cell glow: travelling wave while exploring, filling rows while charging
      const n = pack.cellPos.length;
      const fill = s.soc / 100;
      for (let i = 0; i < n; i++) {
        const p = pack.cellPos[i]!;
        const wave = Math.pow(0.5 + 0.5 * Math.sin(p.z * 9 - time * 3.2 + p.x * 3), 6);
        const rowF = 1 - p.row / (ROWS - 1);
        const charged = s.chargeFlow > 0 ? (rowF <= fill ? 0.35 + 0.65 * Math.pow(Math.max(0, 1 - Math.abs(rowF - fill) * 12), 2) : 0) : 0;
        const vBlue = s.cellsGlow * (0.08 + 0.45 * wave);
        const vGreen = s.chargeFlow * charged;
        c.setRGB(0.15 * vBlue + 0.12 * vGreen, 0.45 * vBlue + 0.75 * vGreen, 1.4 * vBlue + 0.35 * vGreen);
        pack.glows.setColorAt(i, c);
      }
      if (pack.glows.instanceColor) pack.glows.instanceColor.needsUpdate = true;
      pack.glows.visible = s.cellsGlow > 0.01 || s.chargeFlow > 0.01;
      // flows
      blue.uniforms.uAmount!.value = s.driveFlow;
      green.uniforms.uAmount!.value = s.chargeFlow;
      cold.uniforms.uAmount!.value = warm.uniforms.uAmount!.value = Math.max(s.thermal, s.driveFlow * 0.6, s.chargeFlow * 0.8);
      for (const m of [blue, green, cold, warm]) m.uniforms.uTime!.value = time;
      for (const l of lines) if (l.flow) l.flow.visible = (l.flowMat!.uniforms.uAmount!.value as number) > 0.01;
      // the port moves with the rear bodywork when exploded: its cable is not drawn then
      chargeLine.solid.visible = e < 0.02;
      if (chargeLine.flow) chargeLine.flow.visible = chargeLine.flow.visible && e < 0.02;
    },
    anchor(name) {
      return anchors[name]();
    },
    setPortPosition(p) {
      portPos = p.clone();
      rebuildAll(lastE < 0 ? 0 : lastE);
    },
    dispose() {
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.geometry.dispose();
      });
      for (const mat of Object.values(M)) mat.dispose();
      for (const m of [blue, green, cold, warm]) m.dispose();
    },
  };
}
