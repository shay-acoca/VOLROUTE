/**
 * The VOLTROUTE GT's wheels, built in code: a 21-inch, five twin-spoke rim with a diamond-cut face
 * and a dished centre, a low-profile performance tyre turned on a lathe (so it stays perfectly
 * round), a centre cap with a blue ring and five bolts. They replace the source model's rims and
 * tyres, whose star spokes read as bent and whose 36-sided chunky tread had a toothed outline.
 *
 * Local frame of one wheel: the axle along x, the outer face towards +x, y up. The brake disc and
 * caliper of the source model stay where they are, behind the open spokes.
 *
 * At speed a real camera blurs the spokes; drawn sharp at 60 frames a second they strobe and seem
 * to turn backwards. A disc carrying the blurred look fades in as the wheel speeds up (setSpeed).
 */
import * as THREE from 'three';

/** where the tyre's bead sits on the rim, and the tyre's outside radius (as the source model) */
export const BEAD_R = 0.272;
export const TYRE_R = 0.385;
const FACE_R = 0.274;
const HUB_R = 0.082;
const SPOKE_END = 0.258;
const FACE_X = 0.104; // back of the spoke plate at the rim edge
const FACE_T = 0.026; // plate thickness
const DISH = 0.05; // how far the centre sits back from the rim edge

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** spoke geometry as a function of radius: the two spokes of a pair spread apart towards the rim */
const spread = (r: number) => THREE.MathUtils.degToRad(lerp(4.5, 8.2, clamp01((r - HUB_R) / (SPOKE_END - HUB_R))));
const halfWidth = (r: number) => lerp(0.0165, 0.0118, clamp01((r - HUB_R) / (SPOKE_END - HUB_R)) ** 0.7);
const PAIRS = 5;

/** the spoke plate: a disc with ten windows, extruded and bevelled, then dished */
function faceGeometry() {
  const outer = new THREE.Shape();
  outer.absarc(0, 0, FACE_R, 0, Math.PI * 2, false);
  const at = (r: number, a: number) => new THREE.Vector2(r * Math.cos(a), r * Math.sin(a));
  const steps = 14;
  const rIn = HUB_R + 0.012;
  const rOut = 0.25;
  for (let k = 0; k < PAIRS; k++) {
    const c0 = (k / PAIRS) * Math.PI * 2;
    const c1 = ((k + 1) / PAIRS) * Math.PI * 2;
    // the large window between this pair and the next
    const big: THREE.Vector2[] = [];
    const edgeA = (r: number) => c0 + spread(r) + halfWidth(r) / r; // trailing edge of this pair
    const edgeB = (r: number) => c1 - spread(r) - halfWidth(r) / r; // leading edge of the next one
    for (let i = 0; i <= steps; i++) big.push(at(lerp(rIn, rOut, i / steps), edgeA(lerp(rIn, rOut, i / steps))));
    for (let i = 1; i < steps; i++) big.push(at(rOut, lerp(edgeA(rOut), edgeB(rOut), i / steps)));
    for (let i = steps; i >= 0; i--) big.push(at(lerp(rIn, rOut, i / steps), edgeB(lerp(rIn, rOut, i / steps))));
    for (let i = steps - 1; i > 0; i--) big.push(at(rIn, lerp(edgeA(rIn), edgeB(rIn), i / steps)));
    outer.holes.push(new THREE.Path(big.reverse()));
    // the slim slot between the two spokes of the pair, where they have parted
    const slotA = (r: number) => c0 - spread(r) + halfWidth(r) / r;
    const slotB = (r: number) => c0 + spread(r) - halfWidth(r) / r;
    let r0 = rIn;
    while (slotB(r0) - slotA(r0) < THREE.MathUtils.degToRad(1.2) && r0 < rOut) r0 += 0.002;
    const slot: THREE.Vector2[] = [];
    for (let i = 0; i <= steps; i++) slot.push(at(lerp(r0, rOut, i / steps), slotB(lerp(r0, rOut, i / steps))));
    for (let i = steps; i >= 0; i--) slot.push(at(lerp(r0, rOut, i / steps), slotA(lerp(r0, rOut, i / steps))));
    outer.holes.push(new THREE.Path(slot.reverse()));
  }
  const g = new THREE.ExtrudeGeometry(outer, { depth: FACE_T, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.0035, bevelSegments: 2, curveSegments: 72 });
  // shape (x, y) → wheel (y, z); depth → +x; then the dish: the centre sits back
  const dish = (r: number) => -DISH * (1 - clamp01((r - 0.06) / (FACE_R - 0.06))) ** 1.6;
  const p = g.attributes.position as THREE.BufferAttribute;
  const depth = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const sx = p.getX(i);
    const sy = p.getY(i);
    depth[i] = p.getZ(i);
    p.setXYZ(i, FACE_X + depth[i]! + dish(Math.hypot(sx, sy)), sx, sy);
  }
  g.computeVertexNormals();
  // the two faces of the plate (group 0) follow the dish smoothly: their normals come from the
  // surface x = f(r) itself, not from the big flat triangles, which would shade as folds
  const n = g.attributes.normal as THREE.BufferAttribute;
  const lids = g.groups.find((gr) => gr.materialIndex === 0);
  if (lids) {
    const h = 1e-4;
    for (let i = lids.start; i < lids.start + lids.count; i++) {
      const y = p.getY(i);
      const z = p.getZ(i);
      const r = Math.hypot(y, z) || 1e-6;
      const slope = (dish(r + h) - dish(r - h)) / (2 * h);
      const front = depth[i]! > FACE_T / 2 ? 1 : -1;
      const v = new THREE.Vector3(1, (-slope * y) / r, (-slope * z) / r).normalize().multiplyScalar(front);
      n.setXYZ(i, v.x, v.y, v.z);
    }
  }
  return g;
}

/** profile turned about the axle: LatheGeometry turns about y, so (r, x) points are swung onto x */
function lathe(points: [number, number][], segments: number) {
  const g = new THREE.LatheGeometry(points.map(([r, x]) => new THREE.Vector2(r, x)), segments);
  g.rotateZ(-Math.PI / 2);
  return g;
}

function tyreProfile(): [number, number][] {
  // bead → sidewall → rounded shoulder → flat tread → back, as a smooth spline
  const key: [number, number][] = [
    [0.274, -0.124], [0.3, -0.137], [0.332, -0.142], [0.358, -0.138], [0.374, -0.128], [0.382, -0.112], [TYRE_R, -0.09],
    [TYRE_R, 0], [TYRE_R, 0.09], [0.382, 0.112], [0.374, 0.128], [0.358, 0.138], [0.332, 0.142], [0.3, 0.137], [0.274, 0.124],
  ];
  const curve = new THREE.SplineCurve(key.map(([r, x]) => new THREE.Vector2(x, r)));
  return curve.getSpacedPoints(64).map((v) => [v.y, v.x]);
}

/** tread: four circumferential grooves and fine shoulder sipes, as a bump map along the profile */
function treadBump(profile: [number, number][]) {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = profile.length * 8;
  const g = c.getContext('2d')!;
  g.fillStyle = '#808080';
  g.fillRect(0, 0, c.width, c.height);
  const row = (j: number) => (j / (profile.length - 1)) * c.height;
  profile.forEach(([r, x], j) => {
    if (r < TYRE_R - 0.004) return;
    // grooves: dark bands where the profile crosses a groove's line
    for (const gx of [-0.064, -0.022, 0.022, 0.064]) {
      if (Math.abs(x - gx) < 0.0055) {
        g.fillStyle = '#262626';
        g.fillRect(0, row(j) - 4, c.width, 9);
      }
    }
    // sipes on the shoulders, slanted, low contrast (no strobing at speed)
    if (Math.abs(x) > 0.078) {
      g.strokeStyle = 'rgba(40,40,40,0.55)';
      g.lineWidth = 2;
      for (let u = 0; u < c.width; u += 16) {
        g.beginPath();
        g.moveTo(u, row(j) - 4);
        g.lineTo(u + 5 * Math.sign(x), row(j) + 4);
        g.stroke();
      }
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** what the spokes look like smeared by speed: rings of metal and dark, a few streaks */
function blurTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const R = S / 2;
  const px = (r: number) => (r / FACE_R) * R;
  const ring = (r0: number, r1: number, fill: string) => {
    g.beginPath();
    g.arc(R, R, px(r1), 0, Math.PI * 2);
    g.arc(R, R, px(r0), 0, Math.PI * 2, true);
    g.fillStyle = fill;
    g.fill();
  };
  ring(0, 0.05, 'rgba(46,50,56,0.98)');
  ring(0.04, 0.043, 'rgba(43,109,230,0.95)');
  ring(0.05, HUB_R + 0.01, 'rgba(150,156,164,0.96)');
  // spokes: the share of each ring the spokes cover, smeared into a grey veil
  for (let r = HUB_R + 0.01; r < 0.25; r += 0.002) {
    const cover = Math.min(1, (PAIRS * 2 * 2 * halfWidth(r)) / (2 * Math.PI * r) + 0.08);
    const v = Math.round(lerp(44, 196, cover));
    ring(r, r + 0.0022, `rgba(${v},${v + 4},${v + 10},${lerp(0.72, 0.9, cover)})`);
  }
  ring(0.25, FACE_R, 'rgba(170,176,184,0.97)');
  // streaks: thin arcs of light, as a long exposure draws them
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 90; i++) {
    const r = px(lerp(HUB_R, 0.25, Math.random()));
    const a = Math.random() * Math.PI * 2;
    g.beginPath();
    g.arc(R, R, r, a, a + 0.6 + Math.random() * 1.6);
    g.strokeStyle = `rgba(255,255,255,${0.03 + Math.random() * 0.05})`;
    g.lineWidth = 1 + Math.random() * 2;
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface WheelKit {
  /** a new wheel, its outer face towards +x (side 1, the car's left) or -x (side -1) */
  make(side: 1 | -1): THREE.Group;
  /** wheel speed in rad/s: fades the motion-blur disc in above ~15 rad/s (about 20 km/h) */
  setSpeed(omega: number): void;
  /** how much of the turning the spokes show at this speed (the blur carries the rest) */
  spinShare(omega: number): number;
}

export function createWheels(caliperBlue = '#2b6de6'): WheelKit {
  // materials: a diamond-cut face over gloss black sides, a graphite barrel, a satin rubber
  const face = new THREE.MeshPhysicalMaterial({ color: '#c9ced4', metalness: 0.88, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.4 });
  const sides = new THREE.MeshPhysicalMaterial({ color: '#0f1113', metalness: 0.6, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.04 });
  const barrel = new THREE.MeshStandardMaterial({ color: '#2a2e33', metalness: 0.85, roughness: 0.42, side: THREE.DoubleSide });
  const lipMat = new THREE.MeshPhysicalMaterial({ color: '#c3c8ce', metalness: 1, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide });
  const capMat = new THREE.MeshPhysicalMaterial({ color: '#16181b', metalness: 0.7, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.05 });
  const blueMat = new THREE.MeshPhysicalMaterial({ color: caliperBlue, metalness: 0.6, roughness: 0.25, clearcoat: 1 });
  const boltMat = new THREE.MeshStandardMaterial({ color: '#9aa1a8', metalness: 1, roughness: 0.25 });
  const profile = tyreProfile();
  const rubber = new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.84, metalness: 0, bumpMap: treadBump(profile), bumpScale: 2.2 });
  const blurMat = new THREE.MeshStandardMaterial({ map: blurTexture(), metalness: 0.75, roughness: 0.34, transparent: true, opacity: 0, depthWrite: false });

  // geometries, shared by the four wheels
  const faceGeo = faceGeometry();
  const tyreGeo = lathe(profile, 128);
  const barrelGeo = lathe([[0.282, -0.138], [BEAD_R, -0.133], [0.262, -0.12], [0.254, -0.06], [0.25, 0.0], [0.253, 0.07], [0.262, 0.11], [BEAD_R, 0.124]], 96);
  const lipGeo = lathe([[BEAD_R, 0.124], [0.296, 0.13], [0.304, 0.136], [0.302, 0.142], [0.29, 0.145], [FACE_R, 0.144]], 96);
  const capGeo = new THREE.CylinderGeometry(0.044, 0.046, 0.014, 48).rotateZ(-Math.PI / 2).translate(FACE_X - DISH + FACE_T + 0.008, 0, 0);
  const capRingGeo = new THREE.TorusGeometry(0.0415, 0.0022, 8, 64).rotateY(Math.PI / 2).translate(FACE_X - DISH + FACE_T + 0.0155, 0, 0);
  const boltGeo = new THREE.CylinderGeometry(0.0075, 0.0085, 0.016, 6).rotateZ(-Math.PI / 2);
  const blurGeo = new THREE.CircleGeometry(FACE_R, 72).rotateY(Math.PI / 2).translate(0.146, 0, 0);

  const make = (side: 1 | -1) => {
    const wheel = new THREE.Group();
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[]) => {
      const m = new THREE.Mesh(geo, mat);
      wheel.add(m);
      return m;
    };
    add(tyreGeo, rubber).userData.tyre = true;
    add(barrelGeo, barrel);
    add(lipGeo, lipMat);
    add(faceGeo, [face, sides]);
    add(capGeo, capMat);
    add(capRingGeo, blueMat);
    for (let k = 0; k < PAIRS; k++) {
      // bolts between the pairs, on a 72 mm circle, in the dished centre
      const a = ((k + 0.5) / PAIRS) * Math.PI * 2;
      const b = add(boltGeo, boltMat);
      b.position.set(FACE_X - DISH * 0.82 + FACE_T + 0.006, 0.072 * Math.cos(a), 0.072 * Math.sin(a));
    }
    const blur = add(blurGeo, blurMat);
    blur.renderOrder = 1;
    // the right-hand wheels face -x: turned half round about the vertical, never mirrored (a
    // negative scale would turn the faces inside out)
    if (side < 0) wheel.rotation.y = Math.PI;
    return wheel;
  };

  const blurAt = (omega: number) => THREE.MathUtils.smoothstep(Math.abs(omega), 14, 38);
  return {
    make,
    setSpeed(omega) {
      const b = blurAt(omega);
      blurMat.opacity = b * 0.92;
      blurMat.visible = b > 0.001;
    },
    spinShare(omega) {
      // above the blur, the spokes keep turning visibly but no faster than ~14 rad/s, so they never
      // strobe backwards under the veil; below it they turn exactly with the road
      const w = Math.abs(omega);
      const b = blurAt(w);
      return w < 1e-6 ? 1 : lerp(1, Math.min(1, 14 / w), b);
    },
  };
}
