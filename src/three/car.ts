/**
 * Original procedural 3D model of a generic electric crossover (not a specific make or model):
 * painted body, glass greenhouse, lights, wheels, and the platform underneath (battery pack,
 * motors, cooling loop, charge port, cabin). Units are metres; the car points along +x, left side is -z.
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';

export type PartId = 'battery' | 'motor' | 'charging' | 'thermal' | 'regen' | 'cockpit';
export const PART_IDS: PartId[] = ['battery', 'motor', 'charging', 'thermal', 'regen', 'cockpit'];

export const WIDTH = 1.92;
const HALF = WIDTH / 2;
const AXLE_F = 1.45;
const AXLE_R = -1.44;
const WHEEL_R = 0.37;

const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Width factor in plan view: the nose and tail are narrower than the doors. */
export const planWidth = (x: number) => 1 - 0.2 * sstep(0.72, 1, Math.abs(x / 2.4));

function extrude(shape: THREE.Shape, tumble: (y: number) => number): { mesh: THREE.BufferGeometry; edges: THREE.BufferGeometry } {
  const bevel = 0.07;
  const base = new THREE.ExtrudeGeometry(shape, { depth: WIDTH - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: 0.05, bevelSegments: 4, curveSegments: 28 });
  base.translate(0, 0, -(WIDTH - 2 * bevel) / 2);
  const shapeIt = (geo: THREE.BufferGeometry) => {
    const p = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * planWidth(p.getX(i)) * tumble(p.getY(i)));
    geo.deleteAttribute('normal');
    geo.deleteAttribute('uv');
    const merged = mergeVertices(geo, 1e-4);
    merged.computeVertexNormals();
    return merged;
  };
  // Split the long cap triangles so the deformation and the shading stay smooth; edges come from the plain mesh.
  const mesh = shapeIt(new TessellateModifier(0.07, 10).modify(base.clone()));
  const edges = new THREE.EdgesGeometry(shapeIt(base), 28);
  return { mesh, edges };
}

function bodyShape() {
  const s = new THREE.Shape();
  s.moveTo(-2.3, 0.26);
  s.quadraticCurveTo(-2.4, 0.55, -2.36, 0.86);
  s.quadraticCurveTo(-2.33, 1.0, -2.12, 1.03);
  s.lineTo(1.18, 1.05);
  s.quadraticCurveTo(1.95, 1.0, 2.3, 0.8);
  s.quadraticCurveTo(2.45, 0.62, 2.37, 0.42);
  s.lineTo(2.2, 0.25);
  s.lineTo(AXLE_F + 0.423, 0.24);
  s.absarc(AXLE_F, WHEEL_R, 0.43, -0.3, Math.PI + 0.3, false);
  s.lineTo(AXLE_R + 0.411, 0.24);
  s.absarc(AXLE_R, WHEEL_R, 0.43, -0.3, Math.PI + 0.3, false);
  s.lineTo(-2.3, 0.26);
  return s;
}

function cabinShape() {
  const s = new THREE.Shape();
  s.moveTo(-2.12, 0.99);
  s.lineTo(1.22, 1.01);
  s.quadraticCurveTo(0.8, 1.42, 0.3, 1.56);
  s.quadraticCurveTo(-0.55, 1.64, -1.35, 1.5);
  s.quadraticCurveTo(-1.98, 1.36, -2.12, 0.99);
  return s;
}

/** Outer x of the body outline at height y (front or rear end), bevel included, to sit lights on the surface. */
function surfaceX(shape: THREE.Shape, y: number, end: 'front' | 'rear') {
  const pts = shape.extractPoints(32).shape;
  let best = end === 'front' ? -Infinity : Infinity;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    if ((a.y - y) * (b.y - y) > 0 || a.y === b.y) continue;
    const x = a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x);
    best = end === 'front' ? Math.max(best, x) : Math.min(best, x);
  }
  return best + (end === 'front' ? 0.052 : -0.052);
}

const tumble = (y: number) => 1 - 0.25 * Math.min(1, Math.max(0, (y - 1.0) / 0.62));

export interface Car {
  root: THREE.Group;
  /** Materials of the shell, faded out for the x-ray view. */
  shell: { paint: THREE.MeshPhysicalMaterial; glass: THREE.MeshPhysicalMaterial; edges: THREE.LineBasicMaterial };
  parts: Record<PartId, THREE.Object3D[]>;
  wheels: THREE.Object3D[];
  portFlap: THREE.Object3D;
  portGlow: THREE.MeshStandardMaterial;
  cells: THREE.InstancedMesh;
  flows: Record<'drive' | 'charge', { mesh: THREE.Mesh; tex: THREE.Texture }[]>;
  setSoc(soc: number): void;
}

const std = (color: string, metalness = 0.4, roughness = 0.5, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });

function stripes(color: string) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 4;
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.55, color);
  g.addColorStop(0.7, 'rgba(255,255,255,0.95)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 4);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function flowTube(points: [number, number, number][], color: string) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const tex = stripes(color);
  tex.repeat.set(Math.max(2, Math.round(curve.getLength() * 3)), 1);
  const mat = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.026, 8, false), mat);
  mesh.renderOrder = 10;
  mesh.visible = false;
  return { mesh, tex };
}

const tag = <T extends THREE.Object3D>(o: T, part: PartId): T => {
  o.traverse((c) => (c.userData.part = part));
  return o;
};

export function buildCar(): Car {
  const root = new THREE.Group();
  const parts: Record<PartId, THREE.Object3D[]> = { battery: [], motor: [], charging: [], thermal: [], regen: [], cockpit: [] };
  const add = (o: THREE.Object3D, part?: PartId) => {
    if (part) parts[part].push(tag(o, part));
    root.add(o);
    return o;
  };

  // Shell
  const paint = new THREE.MeshPhysicalMaterial({ color: '#8b929b', metalness: 0.82, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.07, transparent: true });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#020304', metalness: 0, roughness: 0.04, clearcoat: 0.7, clearcoatRoughness: 0.03, envMapIntensity: 0.55, transparent: true, opacity: 0.94 });
  const outline = bodyShape();
  const bodyGeo = extrude(outline, () => 1);
  const cabinGeo = extrude(cabinShape(), tumble);
  const body = new THREE.Mesh(bodyGeo.mesh, paint);
  body.castShadow = true;
  root.add(body);
  const cabin = new THREE.Mesh(cabinGeo.mesh, glass);
  cabin.castShadow = true;
  root.add(cabin);
  const edges = new THREE.LineBasicMaterial({ color: '#3984FF', transparent: true, opacity: 0, depthWrite: false });
  root.add(new THREE.LineSegments(bodyGeo.edges, edges));
  root.add(new THREE.LineSegments(cabinGeo.edges, edges));

  // Lights, mirrors and dark sills, placed on the surface
  const led = std('#e8f1ff', 0, 0.2, { emissive: '#dfeaff', emissiveIntensity: 2.2 });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 1.24), led);
  strip.position.set(surfaceX(outline, 0.7, 'front'), 0.7, 0);
  root.add(strip);
  const glassBlack = std('#050608', 0.3, 0.2);
  for (const z of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, 0.26), led);
    lamp.position.set(surfaceX(outline, 0.66, 'front') - 0.02, 0.66, z * 0.5);
    lamp.rotation.y = z * 0.35;
    root.add(lamp);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.075, 0.16), glassBlack);
    mirror.position.set(1.02, 1.1, z * (HALF * planWidth(1.02) * tumble(1.1) + 0.06));
    mirror.castShadow = true;
    root.add(mirror);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.13, 0.03), glassBlack);
    sill.position.set(0.01, 0.32, z * (HALF + 0.005));
    root.add(sill);
  }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 1.36), std('#ff2a3a', 0, 0.3, { emissive: '#ff1f30', emissiveIntensity: 2 }));
  tail.position.set(surfaceX(outline, 0.93, 'rear') + 0.01, 0.93, 0);
  root.add(tail);

  // Wheels with aero covers, and brake discs (regenerative braking chapter)
  const tyre = std('#0d0f12', 0, 0.85);
  const rim = std('#2b3038', 0.9, 0.35);
  const disc = std('#8c939c', 0.95, 0.3);
  const wheels: THREE.Object3D[] = [];
  for (const x of [AXLE_F, AXLE_R]) {
    for (const z of [-1, 1]) {
      const w = new THREE.Group();
      w.position.set(x, WHEEL_R, z * (HALF - 0.16));
      const t = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.27, 48), tyre);
      t.rotation.x = Math.PI / 2;
      t.castShadow = true;
      w.add(t);
      const spin = new THREE.Group();
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.278, 48), rim);
      r.rotation.x = Math.PI / 2;
      spin.add(r);
      for (let k = 0; k < 5; k++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.02), std('#5b636e', 0.9, 0.3));
        spoke.rotation.z = (k * Math.PI) / 5;
        spoke.position.z = z * 0.14;
        spin.add(spoke);
      }
      w.add(spin);
      wheels.push(spin);
      root.add(w);
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 40), disc);
      d.rotation.x = Math.PI / 2;
      d.position.set(x, WHEEL_R, z * (HALF - 0.33));
      add(d, 'regen');
      const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.07), std('#3984FF', 0.4, 0.4));
      caliper.position.set(x - 0.15, WHEEL_R + 0.12, z * (HALF - 0.33));
      add(caliper, 'regen');
    }
  }

  // Battery pack with cell modules (lit according to the state of charge)
  const pack = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.11, 1.44), std('#262b33', 0.6, 0.45));
  pack.position.set(0, 0.235, 0);
  pack.castShadow = true;
  add(pack, 'battery');
  const cols = 8;
  const rows = 4;
  const cells = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.03, 0.3), new THREE.MeshBasicMaterial({ color: '#ffffff' }), cols * rows);
  const m = new THREE.Matrix4();
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) cells.setMatrixAt(i * rows + j, m.makeTranslation(-1.155 + i * 0.33, 0.305, -0.54 + j * 0.36));
  add(cells, 'battery');
  const setSoc = (soc: number) => {
    const lit = Math.round((Math.min(100, Math.max(0, soc)) / 100) * cols);
    const on = new THREE.Color('#39D98A');
    const off = new THREE.Color('#2a3038');
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) cells.setColorAt(i * rows + j, i < lit ? on : off);
    if (cells.instanceColor) cells.instanceColor.needsUpdate = true;
  };
  setSoc(72);

  // Motors, inverters and half-shafts
  const alu = std('#a3abb5', 0.9, 0.32);
  const dark = std('#1b1f25', 0.5, 0.5);
  for (const [x, r, len] of [[AXLE_F, 0.15, 0.36], [AXLE_R, 0.17, 0.42]] as const) {
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 32), alu);
    motor.rotation.x = Math.PI / 2;
    motor.position.set(x, 0.4, 0);
    add(motor, 'motor');
    const inv = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.28), dark);
    inv.position.set(x + (x > 0 ? -0.2 : 0.2), 0.47, 0);
    add(inv, 'motor');
    for (const z of [-1, 1]) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.52, 12), alu);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(x, WHEEL_R, z * 0.46);
      add(shaft, 'motor');
    }
  }

  // Cooling: front radiator and two coolant lines along the pack
  const radiator = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 1.1), std('#1d2a3a', 0.5, 0.45));
  radiator.position.set(2.06, 0.5, 0);
  add(radiator, 'thermal');
  const cold = std('#3984FF', 0.2, 0.35, { emissive: '#3984FF', emissiveIntensity: 0.35 });
  const hot = std('#F5B14C', 0.2, 0.35, { emissive: '#F5B14C', emissiveIntensity: 0.3 });
  for (const [mat, z] of [[cold, 1], [hot, -1]] as const) {
    const pts = [[2.02, 0.45, 0.5 * z], [1.6, 0.32, 0.64 * z], [0.9, 0.27, 0.77 * z], [-0.9, 0.27, 0.77 * z], [-1.3, 0.34, 0.4 * z]].map((p) => new THREE.Vector3(...(p as [number, number, number])));
    add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.024, 8, false), mat), 'thermal');
  }

  // Charge port (rear left quarter) with a hinged flap
  const portGlow = std('#0b1020', 0.2, 0.3, { emissive: '#3984FF', emissiveIntensity: 0 });
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 24), portGlow);
  socket.rotation.x = Math.PI / 2;
  const portX = -1.95;
  const portZ = -(HALF * planWidth(portX)) - 0.005;
  socket.position.set(portX, 0.86, portZ + 0.012);
  add(socket, 'charging');
  const hinge = new THREE.Group();
  hinge.position.set(portX + 0.08, 0.86, portZ);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.012), paint);
  flap.position.x = -0.08;
  hinge.add(flap);
  add(hinge, 'charging');

  // Cabin: screen, steering wheel (left-hand drive) and seats
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.2, 0.34), std('#0a1020', 0.1, 0.3, { emissive: '#3984FF', emissiveIntensity: 0.9 }));
  screen.position.set(0.74, 1.12, 0);
  screen.rotation.z = 0.35;
  add(screen, 'cockpit');
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 12, 40), dark);
  wheel.position.set(0.56, 1.06, -0.38);
  wheel.rotation.y = Math.PI / 2;
  wheel.rotation.x = 0.3;
  add(wheel, 'cockpit');
  const seat = std('#2c2f35', 0, 0.8);
  for (const z of [-0.4, 0.4]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.48), seat);
    base.position.set(0.05, 0.62, z);
    add(base, 'cockpit');
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.48), seat);
    back.position.set(-0.24, 0.95, z);
    back.rotation.z = -0.18;
    add(back, 'cockpit');
  }
  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 1.3), seat);
  bench.position.set(-0.95, 0.64, 0);
  add(bench, 'cockpit');

  // Energy flows
  const drive = [
    flowTube([[0.3, 0.33, 0], [0.9, 0.36, 0], [AXLE_F, 0.42, 0]], '#39D98A'),
    flowTube([[-0.3, 0.33, 0], [-0.9, 0.36, 0], [AXLE_R, 0.42, 0]], '#39D98A'),
  ];
  const charge = [flowTube([[portX, 0.86, portZ], [-1.75, 0.6, -0.7], [-1.2, 0.34, -0.45], [-0.6, 0.32, -0.2]], '#3984FF')];
  for (const f of [...drive, ...charge]) {
    f.mesh.raycast = () => {};
    root.add(f.mesh);
  }

  return { root, shell: { paint, glass, edges }, parts, wheels, portFlap: hinge, portGlow, cells, flows: { drive, charge }, setSoc };
}
