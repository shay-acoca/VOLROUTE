/**
 * The film car: a detailed glTF model (CC BY 4.0, see Credits) re-materialised as the VOLTROUTE GT
 * concept, with an x-ray shell, an exploded layout, spinning wheels, lights and a charge port.
 * World frame after loading: front towards +z, left side towards +x, wheels on y = 0.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { carbonTextures, inletTexture } from './textures';
import { beamMaterial, ghostMaterial } from './shaders';
import { createWheels, TYRE_R } from './wheel';

export const MODEL_URL = '/models/voltroute-gt.glb';

/**
 * Heading of a wheel's axle in the ground plane (radians, from +x towards +z), from a part that lies
 * in the wheel's plane (the brake disc): seen from above, its vertices spread along that plane, so
 * the axle is the direction in which they spread least.
 */
function axleYaw(part: THREE.Object3D): number {
  const v = new THREE.Vector3();
  let n = 0;
  let mx = 0;
  let mz = 0;
  let xx = 0;
  let zz = 0;
  let xz = 0;
  part.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const pos = mesh.geometry.getAttribute('position');
    const step = Math.max(1, Math.floor(pos.count / 4000));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      n++;
      mx += v.x;
      mz += v.z;
      xx += v.x * v.x;
      zz += v.z * v.z;
      xz += v.x * v.z;
    }
  });
  if (!n) return 0;
  mx /= n;
  mz /= n;
  const a = xx / n - mx * mx;
  const c = zz / n - mz * mz;
  const b = xz / n - mx * mz;
  // major axis of the (x, z) spread = the wheel's plane; the axle is at right angles to it
  const plane = 0.5 * Math.atan2(2 * b, a - c);
  let yaw = plane + Math.PI / 2;
  while (yaw > Math.PI / 2) yaw -= Math.PI;
  while (yaw < -Math.PI / 2) yaw += Math.PI;
  return yaw;
}

export const WHEELS = {
  fl: new THREE.Vector3(0.98, 0.38, 1.49),
  fr: new THREE.Vector3(-0.98, 0.38, 1.48),
  rl: new THREE.Vector3(0.98, 0.38, -1.31),
  rr: new THREE.Vector3(-0.98, 0.38, -1.31),
};

/** Paint and trims of the VOLTROUTE GT. */
export const LOOK = {
  paint: '#7b828a',
  caliper: '#1f5bff',
  leather: '#d9d4cb',
};

/** Where each named part goes in the exploded view (world offset at explode = 1). */
const EXPLODE: [RegExp, [number, number, number]][] = [
  [/^BodyDoorLColor1$/, [1.45, 1.05, 0.1]],
  [/^BodyDoorRColor1$/, [-1.45, 1.05, 0.1]],
  [/^BodyHood$/, [0, 1.55, 0.65]],
  [/^BodyRearPanelsColor1$/, [0, 1.55, -0.65]],
  [/^BodyRoofPanel$/, [0, 2.35, 0]],
  [/^BodyWindshield(Gasket|Wipers|WipersBase)?$/, [0, 2.05, 0.35]],
  [/^BodyPillars$/, [0, 1.95, 0]],
  [/^InteriorCage$/, [0, 1.95, 0]],
  [/^InteriorPillar$/, [0, 1.75, 0]],
  [/^BodyPanelsColor2$/, [0, 1.3, 0]],
  [/^InteriorSeats/, [0, 0.95, -0.05]],
  [/^InteriorSteering/, [0, 1.15, 0.3]],
  [/^InteriorDash/, [0, 1.05, 0.3]],
  [/^InteriorPedal/, [0, 0.8, 0.3]],
  [/^Interior(Floor|Floormats|Mid)$/, [0, 0.55, 0]],
  [/^InteriorRear/, [0, 0.6, -0.2]],
  [/^BodyUnderside$/, [0, 0.45, 0]],
  [/^WheelFrontL$/, [0.95, 0, 0.15]],
  [/^WheelRearL$/, [0.95, 0, -0.15]],
  [/^WheelFrontR$/, [-0.95, 0, 0.15]],
  [/^WheelRearR$/, [-0.95, 0, -0.15]],
  [/^Axles$/, [0, 0, 0]],
];

/** Nodes whose surfaces turn see-through in the x-ray (the cabin's seats, wheel and dash stay solid). */
const SHELL = /^(Body|InteriorDoor|InteriorFloor|InteriorFloormats|InteriorMid|InteriorPillar|InteriorRear|InteriorCage)/;

export interface CarRig {
  root: THREE.Group;
  /** solid body meshes (clipped behind the scan plane) */
  setScan(z: number): void;
  setExplode(t: number, lift?: number): void;
  setHeadlights(v: number, time: number, beams?: number): void;
  /** Turns the wheels for this distance travelled (metres), without slipping; speed in m/s sets the blur. */
  roll(distance: number, speed?: number): void;
  setPort(open: number): void;
  /** world position of the charge port inlet (where the plug goes) and its outward normal */
  port: { position: THREE.Vector3; normal: THREE.Vector3 };
  /** world anchors for labels, recomputed with the explode */
  anchor(name: 'door' | 'hood' | 'roof' | 'seats' | 'wheel' | 'glass' | 'lights' | 'cabin'): THREE.Vector3;
  shellSolids: THREE.Mesh[];
  dispose(): void;
}

function nameOf(o: THREE.Object3D): string {
  let x: THREE.Object3D | null = o;
  while (x && !x.name) x = x.parent;
  return x?.name ?? '';
}

export async function loadCar(onProgress?: (f: number) => void, opts: { transmission: boolean } = { transmission: true }): Promise<CarRig> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(MODEL_URL, (e) => {
    if (e.total) onProgress?.(e.loaded / e.total);
  });
  const src = gltf.scene;
  src.updateMatrixWorld(true);

  // Flatten the hierarchy one level so each named part can move on its own.
  const root = new THREE.Group();
  root.name = 'VOLTROUTE GT';
  const top = src.children[0]!;
  for (const child of top.children.slice()) root.attach(child);
  root.attach(top);

  const carbon = carbonTextures(64); // a fine twill on the sills, not a pattern of tiles
  const paint = new THREE.MeshPhysicalMaterial({ color: LOOK.paint, metalness: 0.82, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.35 });
  const carbonMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: carbon.map, normalMap: carbon.normal, normalScale: new THREE.Vector2(0.35, 0.35), metalness: 0.35, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.05 });
  const glass = opts.transmission
    ? // tinted automotive glass: a grey-green tint, sharp reflections, the cabin still readable
      new THREE.MeshPhysicalMaterial({ color: '#b4bec6', metalness: 0, roughness: 0.015, transmission: 0.9, thickness: 0.005, ior: 1.52, envMapIntensity: 1.8, side: THREE.DoubleSide, attenuationColor: new THREE.Color('#1c2a2a'), attenuationDistance: 0.22 })
    : new THREE.MeshPhysicalMaterial({ color: '#0a0e12', metalness: 0, roughness: 0.02, transparent: true, opacity: 0.58, envMapIntensity: 1.9, side: THREE.DoubleSide, depthWrite: false });
  const leather = new THREE.MeshPhysicalMaterial({ color: LOOK.leather, roughness: 0.62, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffffff') });
  const black = new THREE.MeshPhysicalMaterial({ color: '#0b0c0e', roughness: 0.5, sheen: 0.2, sheenRoughness: 0.8 });
  const alcantara = new THREE.MeshStandardMaterial({ color: '#1a1c20', roughness: 0.95 });
  const alu = new THREE.MeshStandardMaterial({ color: '#c4c9cf', metalness: 1, roughness: 0.32 });
  const caliper = new THREE.MeshPhysicalMaterial({ color: LOOK.caliper, metalness: 0.25, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });
  // Lamps: a glossy lens over a chrome reflector, so they read as lamp units even when off, and
  // light up as a crisp LED signature rather than a flat white patch.
  const head = new THREE.MeshPhysicalMaterial({ color: '#9aa3ad', metalness: 0.9, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.02, emissive: '#e4ecff', emissiveIntensity: 0 });
  // tail lamps: deep red lens; kept below the level where tone mapping would wash the red to white
  const tail = new THREE.MeshPhysicalMaterial({ color: '#3a0408', metalness: 0.2, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.03, emissive: '#ff0612', emissiveIntensity: 0 });
  // rear turn signals: amber lens, off (they were glowing all the time)
  const signal = new THREE.MeshPhysicalMaterial({ color: '#3d2304', metalness: 0.2, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03 });

  const shellSolids: THREE.Mesh[] = [];
  const ghosts: THREE.Mesh[] = [];
  const solidPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 10);
  const ghostPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -10);
  const ghost = ghostMaterial(new THREE.Color('#8fb6ff'), 0.6);
  ghost.clippingPlanes = [ghostPlane];

  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });
  for (const mesh of meshes) {
    const src = mesh.material as THREE.MeshStandardMaterial;
    const m = src.name;
    let mat: THREE.Material = src;
    if (m.startsWith('Paint 1')) mat = paint;
    else if (m.startsWith('Paint 2')) mat = carbonMat;
    else if (m === 'Glass') mat = glass;
    else if (m.startsWith('Interior 3')) mat = leather;
    else if (m === 'Interior 2' || m === 'Interior 1') mat = black;
    else if (m === 'Panel Sides' || m === 'Floormat') mat = alcantara;
    else if (m === 'Hardware') mat = alu;
    else if (m === 'Brake') mat = caliper;
    else if (m === 'Headlight') mat = head;
    else if (m === 'Signallight') mat = signal;
    else if (m === 'Brakelight') mat = tail;
    else if (m === 'Disc') {
      src.color.set('#5b6066');
      src.roughness = 0.45;
    } else if (m === 'Dashboard') {
      src.emissive.set('#bcd3ff');
      src.emissiveIntensity = 1.4;
    }
    // keep the baked occlusion from the source materials (their normal maps are a metallic-flake
    // noise that reads as grain at this texture size, so they are left out on purpose)
    if (mat !== src && src.aoMap && (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial && mat !== glass) {
      const withAo = (mat as THREE.MeshStandardMaterial).clone();
      withAo.aoMap = src.aoMap;
      withAo.aoMapIntensity = /Paint/.test(m) ? 0.35 : 1;
      mat = withAo;
    }
    mesh.material = mat;
    // the source rims and tyres give way to the wheels built in wheel.ts
    if (/^(Rim1|Rim2|Tireside|Tiretread)$/.test(m)) mesh.userData.replaced = true;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    const nm = nameOf(mesh);
    if (/Brake(Disc|Pad)/.test(nm)) mesh.userData.part = 'regen';
    if (/^Interior(Steering|Dash)/.test(nm)) mesh.userData.part = 'cockpit';
    if (SHELL.test(nm)) {
      const solid = mesh.material as THREE.Material;
      const clipped = solid.clone();
      clipped.clippingPlanes = [solidPlane];
      mesh.material = clipped;
      shellSolids.push(mesh);
      const g = new THREE.Mesh(mesh.geometry, ghost);
      g.renderOrder = 2;
      g.frustumCulled = false;
      mesh.add(g);
      ghosts.push(g);
    }
  }

  // Wheels. The source model has its front wheels steered about 30°: they are turned back
  // straight about their steering axis (the node origin), so all four axles run along x. Then each
  // wheel gets a pivot at its hub and spins about its own axle; the calipers stay still.
  root.updateMatrixWorld(true);
  for (const n of ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR']) {
    const w = root.getObjectByName(n);
    // measured on the brake disc, a flat ring in the wheel's plane (the source rims are not shipped)
    const disc = root.getObjectByName(`${n}BrakeDisc`);
    if (!w || !disc) continue;
    const yaw = axleYaw(disc);
    if (Math.abs(yaw) > 0.01) w.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), yaw);
  }
  root.updateMatrixWorld(true);
  // Each corner is a chain of groups, so no two animations write the same transform:
  //   corner (moved by the exploded view) → suspension (vertical travel) → steer (yaw about the
  //   kingpin) → spin (roll about the axle) → the wheel. The caliper hangs on the steer group:
  //   it follows the wheel but does not turn with it. All start neutral: straight, no travel.
  const spinners: THREE.Object3D[] = [];
  for (const n of ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR']) {
    const w = root.getObjectByName(n);
    if (!w) continue;
    const corner = new THREE.Group();
    corner.name = `${n}Pivot`;
    w.getWorldPosition(corner.position);
    const suspension = new THREE.Group();
    suspension.name = `${n}Suspension`;
    const steer = new THREE.Group();
    steer.name = `${n}Steer`;
    const spin = new THREE.Group();
    spin.name = `${n}Spin`;
    corner.add(suspension);
    suspension.add(steer);
    steer.add(spin);
    root.add(corner);
    root.updateMatrixWorld(true);
    spin.attach(w);
    const pad = w.getObjectByName(`${n}BrakePad`);
    if (pad) steer.attach(pad);
    corner.userData.explode = w.userData.explode;
    spinners.push(spin);
  }
  // rolling without slipping: angle = distance / radius of the tyre (0.385 m)
  const rollRadius = TYRE_R;

  // New wheels in place of the source rims and tyres (see wheel.ts): same hub, same size, built on
  // the spin group's axle so they turn true; parented to the wheel node, which keeps its name.
  const kit = createWheels();
  root.updateMatrixWorld(true);
  spinners.forEach((spin) => {
    const w = spin.children.find((c) => /^Wheel(Front|Rear)[LR]$/.test(c.name));
    if (!w) return;
    const old: THREE.Mesh[] = [];
    w.traverse((o) => (o as THREE.Mesh).isMesh && o.userData.replaced && old.push(o as THREE.Mesh));
    for (const m of old) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    const side = new THREE.Vector3().setFromMatrixPosition(spin.matrixWorld).x >= 0 ? 1 : -1;
    const wheel = kit.make(side);
    spin.add(wheel);
    wheel.updateMatrixWorld(true);
    w.attach(wheel);
  });
  let rolledLast = 0;
  let spinAngle = 0;

  // Explode targets: offsets stored in each part's parent space.
  const parts: { o: THREE.Object3D; base: THREE.Vector3; off: THREE.Vector3 }[] = [];
  for (const child of root.children) {
    const nm = child.name.replace(/Pivot$/, '').replace(/_\d+$/, '');
    const rule = EXPLODE.find(([re]) => re.test(nm));
    if (!rule) continue;
    parts.push({ o: child, base: child.position.clone(), off: new THREE.Vector3(...rule[1]) });
  }

  // Lights: beams and a soft glow on the floor come from the engine; the cones live here.
  const beamMat = beamMaterial();
  const beams: THREE.Mesh[] = [];
  for (const x of [0.62, -0.62]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.25, 6.5, 32, 1, true), beamMat);
    cone.geometry.translate(0, -3.25, 0);
    cone.rotation.x = -Math.PI / 2 - 0.09;
    cone.position.set(x, 0.66, 2.2);
    cone.renderOrder = 3;
    beams.push(cone);
    root.add(cone);
  }

  // Charge port: found on the left rear quarter by casting a ray at the body.
  const port = buildPort(root, paint);

  const tmp = new THREE.Vector3();
  const anchorsBase: Record<string, THREE.Vector3> = {
    door: new THREE.Vector3(1.12, 0.6, 0.0),
    hood: new THREE.Vector3(0, 0.78, 1.7),
    roof: new THREE.Vector3(0, 1.16, 0.1),
    seats: new THREE.Vector3(0.38, 0.75, -0.3),
    wheel: new THREE.Vector3(1.1, 0.38, 1.49),
    glass: new THREE.Vector3(0, 1.0, 0.95),
    lights: new THREE.Vector3(0.62, 0.66, 2.25),
    cabin: new THREE.Vector3(0.3, 0.85, 0.1),
  };
  const anchorOff: Record<string, THREE.Vector3> = {
    door: new THREE.Vector3(1.45, 1.05, 0.1),
    hood: new THREE.Vector3(0, 1.55, 0.65),
    roof: new THREE.Vector3(0, 2.35, 0),
    seats: new THREE.Vector3(0, 0.95, -0.05),
    wheel: new THREE.Vector3(0.95, 0, 0.15),
    glass: new THREE.Vector3(0, 2.05, 0.35),
    lights: new THREE.Vector3(0, 1.55, 0.65),
    cabin: new THREE.Vector3(0, 1.0, 0.2),
  };
  let explodeNow = 0;
  let liftNow = 0;

  return {
    root,
    shellSolids,
    port: port.world,
    setScan(z) {
      solidPlane.constant = z;
      ghostPlane.constant = -z;
      const any = z < 100;
      for (const g of ghosts) g.visible = any;
    },
    setExplode(t, lift = 0) {
      explodeNow = t;
      liftNow = lift;
      for (const p of parts) {
        tmp.copy(p.off).multiplyScalar(t);
        // body and cabin rise further while the camera looks at the battery (wheels stay)
        if (p.off.y > 0.3) tmp.y += lift * 2.4;
        p.o.position.copy(p.base).add(tmp);
      }
      port.group.position.copy(port.base).add(new THREE.Vector3(0, 1.55 * t + lift * 2.4, -0.65 * t));
    },
    setHeadlights(v, time, beamsVisible = 1) {
      const flicker = v > 0 && v < 1 ? 0.75 + 0.25 * Math.sin(time * 40) * Math.sin(time * 13) : 1;
      // a crisp LED signature: bright enough to read as lit, not so bright that it blooms into a blur
      head.emissiveIntensity = 2.0 * v * flicker;
      tail.emissiveIntensity = 1.5 * Math.min(1, v * 1.5);
      beamMat.uniforms.uAmount!.value = v * (1 - explodeNow) * 0.5 * beamsVisible;
      for (const b of beams) b.visible = v > 0.01 && explodeNow < 0.05 && beamsVisible > 0.01;
    },
    roll(distance, speed = 0) {
      // the spokes turn with the road; at speed the blur disc takes over (see wheel.ts)
      const omega = speed / rollRadius;
      kit.setSpeed(omega);
      spinAngle += ((distance - rolledLast) / rollRadius) * kit.spinShare(omega);
      rolledLast = distance;
      for (const s of spinners) s.rotation.x = spinAngle;
    },
    setPort(open) {
      // closed, the flap is the bodywork itself: only drawn once it starts to open
      port.flap.rotation.y = open * 1.9;
      port.flap.visible = open > 0.01;
      port.inlet.visible = open > 0.02;
    },
    anchor(name) {
      const o = anchorOff[name]!;
      return anchorsBase[name]!.clone().addScaledVector(o, explodeNow).add(new THREE.Vector3(0, o.y > 0.3 ? liftNow * 2.4 : 0, 0));
    },
    dispose() {
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) mat.dispose();
      });
      carbon.map.dispose();
      carbon.normal.dispose();
    },
  };
}

/** A hinged flap and a CCS2 inlet placed on the body surface found by a ray cast. */
function buildPort(root: THREE.Group, paint: THREE.Material) {
  root.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(new THREE.Vector3(2.5, 0.8, -0.98), new THREE.Vector3(-1, 0, 0));
  const targets: THREE.Object3D[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && /^BodyRearPanelsColor1|^BodyPanels/.test(nameOf(o))) targets.push(o);
  });
  const hit = ray.intersectObjects(targets, false)[0];
  const position = hit ? hit.point.clone() : new THREE.Vector3(1.08, 0.8, -0.98);
  const normal = hit?.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize() : new THREE.Vector3(1, 0, 0);
  if (normal.x < 0) normal.negate();

  const group = new THREE.Group();
  group.position.copy(position);
  group.lookAt(position.clone().add(normal));
  const inlet = new THREE.Mesh(new THREE.CircleGeometry(0.052, 40), new THREE.MeshStandardMaterial({ map: inletTexture(), roughness: 0.6, metalness: 0.2, emissive: '#3d7bff', emissiveIntensity: 0.0 }));
  inlet.position.z = 0.002;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.004, 8, 48), new THREE.MeshStandardMaterial({ color: '#05070a', emissive: '#3d7bff', emissiveIntensity: 2.2 }));
  ring.position.z = 0.003;
  inlet.add(ring);
  const hinge = new THREE.Group();
  hinge.position.set(-0.065, 0, 0.006);
  const flap = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.13, 0.006, 3, 0.018), paint);
  flap.position.x = 0.065;
  hinge.add(flap);
  group.add(inlet, hinge);
  root.add(group);
  group.traverse((o) => (o.userData.part = 'charging'));
  return { group, base: group.position.clone(), flap: hinge, inlet, world: { position: position.clone().addScaledVector(normal, 0.004), normal } };
}
