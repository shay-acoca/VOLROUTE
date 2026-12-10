/**
 * Wind-tunnel streamlines that follow the real body surface: lanes over the roof and along the
 * left flank are traced by ray casting the car, smoothed, then drawn as thin tubes with smoke
 * pulses running from nose to tail.
 */
import * as THREE from 'three';

const owner = (o: THREE.Object3D) => {
  let x: THREE.Object3D | null = o;
  while (x && !x.name) x = x.parent;
  return x?.name ?? '';
};

export function buildAirflow(car: THREE.Object3D) {
  const group = new THREE.Group();
  group.name = 'Airflow';
  car.updateMatrixWorld(true);
  const targets: THREE.Mesh[] = [];
  car.traverse((o) => {
    const m = o as THREE.Mesh;
    // the outer body panels are enough to trace the air (and far cheaper than the whole model)
    if (m.isMesh && (m.material as THREE.Material).blending !== THREE.AdditiveBlending && /^Body(Hood|Rear|Roof|Windshield$|Pillars|Panels|Door[LR]Color)/.test(owner(m))) targets.push(m);
  });
  // the flank lines also go round the tyres, which stand out of the body
  const flankTargets = [...targets];
  car.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && /^Wheel(Front|Rear)[LR]$/.test(owner(m))) flankTargets.push(m);
  });
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const left = new THREE.Vector3(-1, 0, 0);
  const curves: THREE.Curve<THREE.Vector3>[] = [];
  const zs: number[] = [];
  for (let z = 4.2; z >= -4.0; z -= 0.12) zs.push(z);

  const smoothPts = (pts: THREE.Vector3[], passes: number, key: 'x' | 'y') => {
    for (let k = 0; k < passes; k++) for (let i = 1; i < pts.length - 1; i++) pts[i]![key] = (pts[i - 1]![key] + pts[i]![key] * 2 + pts[i + 1]![key]) / 4;
    return pts;
  };

  // over the top: hit height + clearance that grows with distance from the body
  for (const x of [-0.72, -0.58, -0.44, -0.3, -0.16, -0.02, 0.12, 0.26, 0.4, 0.54, 0.66, 0.78]) {
    const pts: THREE.Vector3[] = [];
    for (const z of zs) {
      ray.set(new THREE.Vector3(x, 3, z), down);
      const hit = ray.intersectObjects(targets, false)[0];
      const y = hit && hit.point.y > 0.2 ? hit.point.y + 0.035 : 0.25;
      pts.push(new THREE.Vector3(x, y, z));
    }
    // air leaves the tail at roof height and settles slowly
    let last = 0;
    for (let i = 0; i < pts.length; i++) if (pts[i]!.y > 0.26) last = i;
    for (let i = last + 1; i < pts.length; i++) pts[i]!.y = Math.max(pts[i]!.y, pts[last]!.y - (i - last) * 0.012);
    let first = pts.findIndex((p) => p.y > 0.26);
    if (first < 0) first = 0;
    for (let i = 0; i < first; i++) pts[i]!.y = pts[first]!.y - (first - i) * 0.006;
    curves.push(new THREE.CatmullRomCurve3(smoothPts(pts, 6, 'y')));
  }
  // along the left flank at four heights
  for (const y of [0.46, 0.58, 0.7, 0.82]) {
    const pts: THREE.Vector3[] = [];
    for (const z of zs) {
      ray.set(new THREE.Vector3(3, y, z), left);
      const hit = ray.intersectObjects(flankTargets, false)[0];
      const x = hit && hit.point.x > 0.3 ? hit.point.x + 0.04 : 0.95;
      pts.push(new THREE.Vector3(x, y, z));
    }
    curves.push(new THREE.CatmullRomCurve3(smoothPts(pts, 8, 'x')));
  }

  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAmount: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      varying vec2 vUv; varying float vPhase;
      void main(){ vUv = uv; vPhase = aPhase; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uAmount; varying vec2 vUv; varying float vPhase;
      void main(){
        float x = vUv.x;
        float t = fract(x * 3.0 - uTime * 0.6 + vPhase);
        // a puff of smoke with a bright head and a long fading tail, like a wind-tunnel smoke rake
        float streak = pow(smoothstep(0.0, 0.85, t) * (1.0 - smoothstep(0.86, 1.0, t)), 1.6);
        float ends = smoothstep(0.0, 0.14, x) * (1.0 - smoothstep(0.82, 1.0, x));
        vec3 c = vec3(0.74, 0.85, 1.0) * (0.07 + streak * 1.25) * ends * uAmount;
        gl_FragColor = vec4(c, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  curves.forEach((c, i) => {
    // ~1 cm wide: thin enough to read as smoke lines, wide enough to show at the camera's distance
    const geo = new THREE.TubeGeometry(c, 240, 0.005, 6, false);
    geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position!.count).fill((i * 0.37) % 1), 1));
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = 6;
    group.add(m);
  });
  group.visible = false;
  return {
    group,
    update(amount: number, time: number) {
      group.visible = amount > 0.01;
      mat.uniforms.uAmount!.value = amount;
      mat.uniforms.uTime!.value = time;
    },
    dispose() {
      group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      mat.dispose();
    },
  };
}
