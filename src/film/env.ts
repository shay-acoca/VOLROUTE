/**
 * The three sets the car moves through — the black lab, the night road to the Galilee and the
 * charging hub — plus the light rig that feeds the car's reflections. All three share one floor
 * (planar reflection under an analytic floor shader) and one sky dome; weights blend them.
 */
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { floorMaterial, laserMaterial, skyMaterial } from './shaders';
import { noiseTexture, screenTexture } from './textures';

export interface EnvState {
  studio: number;
  road: number;
  hub: number;
  offset: number;
  carZ: number;
  focus: [number, number];
  headlights: number;
  lift: number;
  scanZ: number;
  laser: number;
  plug: number;
  soc: number;
  chargeFlow: number;
}

export interface Environment {
  /** visible set pieces */
  group: THREE.Group;
  /** emissive light shapes rendered into the reflection cube */
  envScene: THREE.Scene;
  update(s: EnvState, time: number): void;
  /** where the charge cable starts and the plug sits when holstered */
  holster: THREE.Vector3;
  setPlugTarget(p: THREE.Vector3, n: THREE.Vector3): void;
  dispose(): void;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const LAMP_SPACING = 40;
/** the charger stands beside the car, a little behind its charge port */
const PYLON_X = 1.95;
const PYLON_Z = -2.05;

/** Places a mesh (three.js transforms are not assignable, only mutable). */
function put<T extends THREE.Object3D>(o: T, pos: THREE.Vector3, rot?: THREE.Euler): T {
  o.position.copy(pos);
  if (rot) o.rotation.copy(rot);
  return o;
}

function lightformer(w: number, h: number, color: THREE.ColorRepresentation, pos: THREE.Vector3, look: THREE.Vector3) {
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, toneMapped: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.copy(pos);
  m.lookAt(look);
  m.userData.base = new THREE.Color(color);
  return m;
}

export function buildEnvironment(opts: { reflections: boolean; resolution: number }): Environment {
  const group = new THREE.Group();
  group.name = 'Sets';
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#000000');

  // sky dome
  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 48, 24), skyMaterial());
  sky.renderOrder = -10;
  group.add(sky);

  // floor: reflection + floor shader on top
  const noise = noiseTexture(256, 1, 11);
  let mirror: Reflector | undefined;
  if (opts.reflections) {
    mirror = new Reflector(new THREE.PlaneGeometry(90, 90), { textureWidth: opts.resolution, textureHeight: opts.resolution, color: 0x9aa3ad, clipBias: 0.002 });
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.y = -0.0005;
    group.add(mirror);
  }
  const floor = floorMaterial(noise);
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), floor.mat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.renderOrder = 1;
  if (!opts.reflections) floor.mat.transparent = false;
  group.add(floorMesh);

  // x-ray laser: a vertical sheet across the car and its line on the floor
  const laserMat = laserMaterial();
  const laser = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.9), laserMat);
  laser.position.y = 0.95;
  laser.renderOrder = 5;
  group.add(laser);

  // --- studio light rig (reflections only)
  const studio = new THREE.Group();
  studio.add(
    lightformer(6, 1.8, new THREE.Color(3.2, 3.2, 3.3), V(0, 5.2, 0.2), V(0, 0, 0.2)),
    lightformer(9, 0.32, new THREE.Color(2.2, 2.3, 2.5), V(5.2, 1.25, 0), V(0, 1.25, 0)),
    lightformer(9, 0.32, new THREE.Color(2.2, 2.3, 2.5), V(-5.2, 1.25, 0), V(0, 1.25, 0)),
    lightformer(9, 0.18, new THREE.Color(0.9, 1.0, 1.2), V(4.8, 2.8, 0), V(0, 1.2, 0)),
    lightformer(9, 0.18, new THREE.Color(0.9, 1.0, 1.2), V(-4.8, 2.8, 0), V(0, 1.2, 0)),
    lightformer(3.5, 0.7, new THREE.Color(1.4, 1.5, 1.7), V(0, 2.2, -6.5), V(0, 1, 0)),
    lightformer(4.5, 0.22, new THREE.Color(0.25, 0.45, 1.2), V(0, 0.35, 6.5), V(0, 0.5, 0)),
  );
  envScene.add(studio);

  // --- road: lamp heads (reflections + visible), poles, guard rails
  const road = new THREE.Group();
  const roadEnv = new THREE.Group();
  const lampN = 14;
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.11, 9, 10);
  poleGeo.translate(0, 4.5, 0);
  const armGeo = new THREE.BoxGeometry(2.2, 0.08, 0.12);
  const headGeo = new RoundedBoxGeometry(0.9, 0.12, 0.32, 2, 0.04);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#3a3f45', metalness: 0.9, roughness: 0.5 });
  const headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.5, 4.6, 3.6), toneMapped: false });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampN * 2);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, lampN * 2);
  const heads = new THREE.InstancedMesh(headGeo, headMat, lampN * 2);
  const envHeads = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.6, 0.6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 7.6, 6), side: THREE.DoubleSide, toneMapped: false }), lampN * 2);
  road.add(poles, arms, heads);
  roadEnv.add(envHeads);
  // guard rails: a W-beam profile on posts
  const beam = new THREE.Shape();
  beam.moveTo(0, 0);
  beam.bezierCurveTo(0.04, 0.05, 0.04, 0.1, 0, 0.15);
  beam.bezierCurveTo(0.04, 0.2, 0.04, 0.26, 0, 0.31);
  beam.lineTo(-0.01, 0.31);
  beam.bezierCurveTo(0.03, 0.26, 0.03, 0.2, -0.01, 0.155);
  beam.bezierCurveTo(0.03, 0.1, 0.03, 0.05, -0.01, 0);
  beam.closePath();
  const railGeo = new THREE.ExtrudeGeometry(beam, { depth: 160, bevelEnabled: false, curveSegments: 6 });
  railGeo.translate(0, 0.45, -80);
  const railMat = new THREE.MeshStandardMaterial({ color: '#8d959e', metalness: 1, roughness: 0.38 });
  for (const s of [-1, 1]) {
    const r = new THREE.Mesh(railGeo, railMat);
    r.position.x = s * 7.1;
    r.scale.x = s;
    road.add(r);
  }
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), poleMat, 80);
  road.add(posts);
  // night glow on the horizon and a few distant lights (bokeh)
  const city = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 600 }, (_, i) => {
      const k = Math.floor(i / 3);
      const a = (k / 200) * Math.PI * 2 + Math.sin(k * 12.9) * 0.2;
      const r = 120 + Math.sin(k * 7.1) * 25;
      return i % 3 === 0 ? Math.sin(a) * r : i % 3 === 1 ? 0.8 + Math.abs(Math.sin(k * 3.3)) * 3.5 : Math.cos(a) * r;
    }), 3)),
    new THREE.PointsMaterial({ color: new THREE.Color(2.4, 1.7, 1.1), size: 0.9, sizeAttenuation: true, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }),
  );
  road.add(city);
  roadEnv.add(lightformer(240, 6, new THREE.Color(0.35, 0.2, 0.1), V(0, 2, -110), V(0, 2, 0)));
  envScene.add(roadEnv);
  group.add(road);

  // --- charging hub: canopy, columns, two chargers, cable and plug
  const hub = new THREE.Group();
  const hubEnv = new THREE.Group();
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#1b1e22', metalness: 0.6, roughness: 0.45 });
  hub.add(put(new THREE.Mesh(new RoundedBoxGeometry(16, 0.36, 10, 2, 0.08), canopyMat), V(0, 4.4, -0.5)));
  const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 4.3, 4.8), toneMapped: false });
  for (let i = 0; i < 5; i++) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(13, 0.02, 0.07), ledMat);
    strip.position.set(0, 4.21, -4 + i * 1.9);
    hub.add(strip);
    hubEnv.add(lightformer(13, 0.3, new THREE.Color(3.2, 3.4, 3.8), V(0, 4.2, -4 + i * 1.9), V(0, 0, -4 + i * 1.9)));
  }
  const colMat = new THREE.MeshStandardMaterial({ color: '#9aa1a9', metalness: 1, roughness: 0.3 });
  for (const x of [-6.5, 6.5]) for (const z of [-4.5, 3.5]) hub.add(put(new THREE.Mesh(new RoundedBoxGeometry(0.28, 4.4, 0.28, 2, 0.05), colMat), V(x, 2.2, z)));
  const screen = screenTexture();
  const pylon = (x: number, active: boolean) => {
    const g = new THREE.Group();
    g.add(put(new THREE.Mesh(new RoundedBoxGeometry(0.42, 1.95, 0.3, 4, 0.06), new THREE.MeshPhysicalMaterial({ color: '#2a2e33', metalness: 0.85, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 })), V(0, 0.975, 0)));
    g.add(put(new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.06, 0.38, 2, 0.02), colMat), V(0, 0.03, 0)));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.45), active ? new THREE.MeshBasicMaterial({ map: screen.texture, toneMapped: false }) : new THREE.MeshBasicMaterial({ color: '#0b1220' }));
    scr.position.set(0, 1.38, 0.151);
    g.add(scr);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.018, 1.6, 0.02), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.4, 5), toneMapped: false }));
    blade.position.set(0.2, 1.0, 0.13);
    g.add(blade);
    g.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.09, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#0d0f12', roughness: 0.6, side: THREE.DoubleSide })), V(0.12, 0.98, 0.21)));
    g.position.set(x, 0, PYLON_Z);
    g.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2;
    hubEnv.add(lightformer(0.1, 1.6, new THREE.Color(0.4, 1, 3.5), V(x, 1, PYLON_Z), V(0, 1, PYLON_Z)));
    return g;
  };
  const myPylon = pylon(PYLON_X, true);
  hub.add(myPylon, pylon(-PYLON_X, false));
  // a second car bay behind, a low wall with planting and the night beyond
  hub.add(put(new THREE.Mesh(new RoundedBoxGeometry(16, 0.9, 0.5, 2, 0.06), new THREE.MeshStandardMaterial({ color: '#2b2e31', roughness: 0.85 })), V(0, 0.45, -6)));
  envScene.add(hubEnv);
  group.add(hub);

  // plug and cable
  const holster = V(PYLON_X - 0.21, 1.04, PYLON_Z + 0.12);
  const plug = new THREE.Group();
  const plugMat = new THREE.MeshPhysicalMaterial({ color: '#111316', roughness: 0.42, clearcoat: 0.5 });
  plug.add(put(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.052, 0.07, 32), plugMat), V(0, 0, 0), new THREE.Euler(Math.PI / 2, 0, 0)));
  plug.add(put(new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.05, 0.07, 2, 0.015), plugMat), V(0, -0.055, 0)));
  plug.add(put(new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.2, 0.05, 2, 0.02), plugMat), V(0, -0.1, -0.11), new THREE.Euler(-0.75, 0, 0)));
  plug.add(put(new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.004, 8, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.0, 3.5), toneMapped: false })), V(0, 0, 0.034)));
  hub.add(plug);
  const cableMat = new THREE.MeshStandardMaterial({ color: '#0b0c0d', roughness: 0.55 });
  const cable = new THREE.Mesh(new THREE.BufferGeometry(), cableMat);
  hub.add(cable);
  let target = { p: V(1.08, 0.8, -0.98), n: V(1, 0, 0) };
  let lastPlug = -1;
  let lastCarZ = 99;
  const placePlug = (t: number, carZ: number) => {
    // from the holster on the pylon's side, along an arc, into the port along its normal
    const port = target.p.clone().add(V(0, 0, carZ));
    const approach = port.clone().addScaledVector(target.n, 0.22);
    const home = holster.clone();
    const tt = THREE.MathUtils.smootherstep(t, 0, 1);
    let pos: THREE.Vector3;
    if (tt < 0.8) {
      const k = tt / 0.8;
      pos = home.clone().lerp(approach, k).add(V(0, Math.sin(k * Math.PI) * 0.25, 0));
    } else pos = approach.clone().lerp(port, (tt - 0.8) / 0.2);
    plug.position.copy(pos);
    const into = target.n.clone().negate();
    const fromDir = V(0, -1, 0);
    plug.quaternion.setFromUnitVectors(V(0, 0, 1), fromDir.lerp(into, tt).normalize());
    const tail = pos.clone().add(V(0, -0.2, 0)).addScaledVector(plug.getWorldDirection(V(0, 0, 0)), -0.18);
    const exit = V(PYLON_X - 0.15, 0.45, PYLON_Z);
    const sag = exit.clone().lerp(tail, 0.5).add(V(0, -0.35 - 0.2 * (1 - tt), 0));
    const curve = new THREE.CatmullRomCurve3([exit, V(PYLON_X - 0.25, 0.12, PYLON_Z + 0.2), sag, tail, pos.clone().addScaledVector(plug.getWorldDirection(V(0, 0, 0)), -0.06)], false, 'centripetal');
    cable.geometry.dispose();
    cable.geometry = new THREE.TubeGeometry(curve, 64, 0.016, 10, false);
  };

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = V(1, 1, 1);
  const setLamps = (offset: number) => {
    let k = 0;
    for (let i = 0; i < lampN; i++) {
      const z = 80 - ((((i * LAMP_SPACING + offset) % (lampN * LAMP_SPACING)) + lampN * LAMP_SPACING) % (lampN * LAMP_SPACING));
      for (const s of [-1, 1]) {
        q.setFromAxisAngle(V(0, 1, 0), 0);
        poles.setMatrixAt(k, m4.compose(V(s * 7.8, 0, z), q, one));
        arms.setMatrixAt(k, m4.compose(V(s * 6.8, 8.95, z), q, one));
        heads.setMatrixAt(k, m4.compose(V(s * 5.9, 8.88, z), q, one));
        envHeads.setMatrixAt(k, m4.compose(V(s * 5.9, 8.8, z), q, one));
        k++;
      }
    }
    for (const im of [poles, arms, heads, envHeads]) im.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 40; i++) {
      const z = 80 - ((((i * 4 + offset) % 160) + 160) % 160);
      posts.setMatrixAt(i * 2, m4.makeTranslation(7.15, 0.4, z));
      posts.setMatrixAt(i * 2 + 1, m4.makeTranslation(-7.15, 0.4, z));
    }
    posts.instanceMatrix.needsUpdate = true;
  };
  setLamps(0);

  const skyMat = sky.material as THREE.ShaderMaterial;
  const scaleEmissive = (g: THREE.Group, w: number) => {
    g.visible = w > 0.001;
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && o.userData.base) (m.material as THREE.MeshBasicMaterial).color.copy(o.userData.base as THREE.Color).multiplyScalar(w);
    });
  };

  return {
    group,
    envScene,
    holster,
    setPlugTarget(p, n) {
      target = { p: p.clone(), n: n.clone() };
      lastPlug = -1;
    },
    update(s, time) {
      const u = floor.uniforms;
      u.uStudio.value = s.studio;
      u.uRoad.value = s.road;
      u.uHub.value = s.hub;
      u.uOffset.value = s.offset;
      u.uCar.value.set(0, 0, s.carZ);
      u.uFocus.value.set(s.focus[0], s.focus[1]);
      u.uHeadlights.value = s.headlights;
      u.uLift.value = s.lift;
      u.uScanZ.value = s.scanZ;
      u.uLaser.value = s.laser;
      u.uTime.value = time;
      skyMat.uniforms.uStudio!.value = s.studio;
      skyMat.uniforms.uRoad!.value = s.road;
      skyMat.uniforms.uHub!.value = s.hub;
      laser.visible = s.laser > 0.01;
      laser.position.z = s.scanZ;
      laserMat.uniforms.uAmount!.value = s.laser;
      road.visible = s.road > 0.01;
      hub.visible = s.hub > 0.01;
      if (road.visible) setLamps(s.offset);
      scaleEmissive(studio, s.studio);
      scaleEmissive(roadEnv, s.road);
      envHeads.visible = s.road > 0.01;
      (envHeads.material as THREE.MeshBasicMaterial).color.setRGB(9 * s.road, 7.6 * s.road, 6 * s.road);
      scaleEmissive(hubEnv, s.hub);
      if (hub.visible) {
        if (Math.abs(s.plug - lastPlug) > 0.001 || Math.abs(s.carZ - lastCarZ) > 0.001) {
          placePlug(s.plug, s.carZ);
          lastPlug = s.plug;
          lastCarZ = s.carZ;
        }
        screen.draw(s.soc, s.chargeFlow > 0.05 ? 172 + Math.sin(time * 2) * 3 : 0, s.chargeFlow > 0.05);
      }
      if (mirror) mirror.visible = true;
    },
    dispose() {
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh || (o as THREE.Points).isPoints) {
          m.geometry.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats) mat.dispose();
        }
      });
      envScene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
      mirror?.dispose();
      noise.dispose();
      screen.texture.dispose();
    },
  };
}
