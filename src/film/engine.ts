/**
 * The film's renderer: one WebGL canvas, the car, its platform and three sets, driven by the
 * scroll progress through `filmState`. Quality tiers trade reflections, bloom and resolution for
 * frame rate; the engine drops a tier on its own when frames get slow.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { filmState, SCAN_FRONT, type FilmState } from './timeline';
import { loadCar, type CarRig } from './car';
import { buildPowertrain, type PartId, type Powertrain } from './powertrain';
import { buildEnvironment, type Environment } from './env';
import { buildAirflow } from './airflow';
import { buildGiant } from './giant';
import { DEMO_CAR } from './story';

export type Quality = 'high' | 'medium' | 'low';
export type { PartId };

export interface FilmOptions {
  quality: Quality;
  reducedMotion: boolean;
  socAt?: (p: number) => number;
  onLoad?: (fraction: number) => void;
  onQualityDrop?: (q: Quality) => void;
  onFail?: (why: string) => void;
  /** keep the tier and the render size (screenshots and recordings on slow software renderers) */
  fixedQuality?: boolean;
}

export type Projector = (v: THREE.Vector3) => { x: number; y: number; visible: boolean };
export type AnchorName = Parameters<CarRig['anchor']>[0] | Parameters<Powertrain['anchor']>[0] | 'port';

export interface Film {
  setProgress(p: number): void;
  /** jump to the target progress without easing (captures, tests) */
  snap(): void;
  /** internals for the capture script */
  debug(): { scene: THREE.Scene; camera: THREE.PerspectiveCamera; three: typeof THREE };
  /** stop the frame loop and render frames on demand (captures) */
  step(dt: number, frames?: number): void;
  /** Free-look mode (anatomy page): a fixed state, the camera orbits with the pointer. */
  setManual(state: Partial<FilmState> | null): void;
  onFrame(cb: (s: FilmState, anchor: (name: AnchorName) => { x: number; y: number; visible: boolean }) => void): void;
  ready: Promise<void>;
  canvas: HTMLCanvasElement;
  quality(): Quality;
  /** objects tagged with a platform part, for picking */
  pick(clientX: number, clientY: number): PartId | undefined;
  dispose(): void;
}

const TIERS: Record<Quality, { dpr: number; msaa: number; bloom: boolean; reflections: number; transmission: boolean; cube: number; cubeEvery: number }> = {
  high: { dpr: 1.6, msaa: 4, bloom: true, reflections: 512, transmission: true, cube: 256, cubeEvery: 2 },
  medium: { dpr: 1.25, msaa: 0, bloom: true, reflections: 384, transmission: false, cube: 128, cubeEvery: 4 },
  low: { dpr: 1, msaa: 0, bloom: false, reflections: 0, transmission: false, cube: 64, cubeEvery: 0 },
};

/** Clears NaN/Inf pixels (degenerate normals in a model, half-float overflow) before bloom spreads them. */
const SanitizeShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      bool bad = c.r != c.r || c.g != c.g || c.b != c.b || c.r > 6.0e4 || c.g > 6.0e4 || c.b > 6.0e4;
      gl_FragColor = bad ? vec4(0.0, 0.0, 0.0, 1.0) : vec4(min(c.rgb, vec3(48.0)), 1.0);
    }`,
};

const FinalShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uBlack: { value: 0 }, uVignette: { value: 0.9 }, uGrain: { value: 0.035 } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uBlack, uVignette, uGrain; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5;
      float r = dot(d, d);
      vec2 off = d * r * 0.006;
      vec3 c = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      c *= mix(1.0, (1.0 - smoothstep(0.15, 0.85, r * 1.6)), uVignette);
      c += (hash(vUv * 1000.0 + uTime) - 0.5) * uGrain;
      c *= 1.0 - uBlack;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export function createFilm(canvas: HTMLCanvasElement, opts: FilmOptions): Film {
  let tier = opts.quality;
  let T = TIERS[tier];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: tier === 'low', alpha: false, powerPreference: 'high-performance', stencil: false });
  renderer.setClearColor('#030405');
  renderer.localClippingEnabled = true;
  // glass refraction sampled at half resolution: invisible through tinted glass, much cheaper
  renderer.transmissionResolutionScale = 0.5;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#030405', 0.0);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 400);

  // reflection cube, fed by the light rigs of the sets
  let cubeRT = new THREE.WebGLCubeRenderTarget(T.cube, { type: THREE.HalfFloatType, generateMipmaps: false });
  let cubeCam = new THREE.CubeCamera(0.1, 400, cubeRT);
  scene.environment = cubeRT.texture;
  scene.environmentIntensity = 1;

  const key = new THREE.DirectionalLight('#ffffff', 1.4);
  key.position.set(3, 7, 4);
  const fill = new THREE.DirectionalLight('#9db8ff', 0.35);
  fill.position.set(-5, 2, -4);
  // street lamps sweeping over the car on the road (the nearest lamp on each side)
  const lamps = [new THREE.PointLight('#ffd9b0', 0, 0, 2), new THREE.PointLight('#ffd9b0', 0, 0, 2)];
  const rim = new THREE.DirectionalLight('#7fa8ff', 0);
  rim.position.set(-2, 3, -8);
  scene.add(key, fill, rim, ...lamps);

  const env: Environment = buildEnvironment({ reflections: T.reflections > 0, resolution: T.reflections || 256 });
  scene.add(env.group);
  // the sky also has to appear in reflections
  const skyCopy = env.group.children[0] as THREE.Mesh;
  env.envScene.add(new THREE.Mesh(skyCopy.geometry, skyCopy.material));

  const rig = new THREE.Group();
  rig.name = 'Car rig';
  scene.add(rig);
  const platform = buildPowertrain();
  rig.add(platform.group);

  let car: CarRig | undefined;
  let carCorners: THREE.Vector3[] = [];
  let airflow: ReturnType<typeof buildAirflow> | undefined;
  // the wind tunnel's giant figure, behind the car
  const giant = buildGiant(DEMO_CAR.dragCd.toFixed(2));
  scene.add(giant.mesh);
  let compiled = false;
  const ready = loadCar(opts.onLoad, { transmission: T.transmission }).then(async (c) => {
    car = c;
    rig.add(c.root);
    carCorners = [0, 1, 2, 3, 4, 5, 6, 7].map(() => new THREE.Vector3());
    platform.setPortPosition(c.port.position);
    env.setPlugTarget(c.port.position, c.port.normal);
    // compile every material before the first frame, in parallel where the driver allows it
    try {
      await renderer.compileAsync(scene, camera);
    } catch {
      /* compiles on first render instead */
    }
    compiled = true;
    // the streamlines need ray casts against the body: done once the page is idle
    const idle = (cb: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 4000 }) : setTimeout(cb, 1500));
    idle(() => {
      if (disposed || tier === 'low') return;
      airflow = buildAirflow(c.root);
      rig.add(airflow.group);
    });
  });
  ready.catch((e) => opts.onFail?.(String(e?.message ?? e)));

  // post-processing
  let composer: EffectComposer | undefined;
  let bloom: UnrealBloomPass | undefined;
  let final: ShaderPass | undefined;
  const buildComposer = () => {
    composer?.dispose();
    composer = undefined;
    if (tier === 'low') {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      return;
    }
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: T.msaa });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new ShaderPass(SanitizeShader));
    if (T.bloom) {
      // a tight radius: lamps and the laser glow, without a halo that softens the car around them
      bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.5, 0.26, 0.92);
      composer.addPass(bloom);
    }
    composer.addPass(new OutputPass());
    final = new ShaderPass(FinalShader);
    composer.addPass(final);
    // the medium tier renders without MSAA: smooth the edges after tone mapping instead
    if (!T.msaa) composer.addPass(new SMAAPass());
  };

  let distScale = 1;
  let portrait = false;
  /** a phone held sideways */
  let short = false;
  let resScale = 1;
  const _t = new THREE.Vector3();
  const _p = new THREE.Vector3();
  const fitCam = new THREE.PerspectiveCamera();
  /**
   * Phones: measures the car on screen and steps back along the view line until it fits (wheels and
   * lamps in frame). Portrait: across the narrow width, then centred. Landscape phones (short
   * screens): with the car kept beside the text, where the composition puts it (shiftX). On the road,
   * where the barriers sit just behind the camera, it opens the lens instead of stepping back.
   * Close-ups (fit < 1) keep part of their crop. Returns the lens factor and the horizontal centring.
   */
  const fitCar = (s: FilmState, tx: number, ty: number, tz: number, shiftX: number | null) => {
    const fit = s.cam.fit ?? 1;
    let lens = 1;
    let mid = 0;
    if (!carCorners.length || fit < 0.01) return { lens, sx: 0 };
    // the body's box in rig space (not the light beams, which reach far ahead), grown with the exploded view
    const e = s.explode;
    const hw = 1.0 + 0.7 * e;
    const top = 1.25 + 1.6 * e + 2.4 * s.lift;
    carCorners.forEach((c, i) => c.set(i & 1 ? hw : -hw, i & 2 ? top : 0.02, (i & 4 ? 2.42 + 0.5 * e : -1.94 - 0.5 * e) + s.carZ));
    _t.set(tx, ty, tz);
    for (let i = 0; i < 3; i++) {
      fitCam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(s.cam.fov / 2)) * lens));
      fitCam.aspect = camera.aspect;
      fitCam.position.copy(camera.position);
      fitCam.lookAt(_t);
      fitCam.updateProjectionMatrix();
      fitCam.updateMatrixWorld();
      let lo = Infinity;
      let hi = -Infinity;
      let bot = Infinity;
      let up = -Infinity;
      for (const c of carCorners) {
        _p.copy(c).project(fitCam);
        if (_p.z > 1 || _p.z < -1) continue;
        lo = Math.min(lo, _p.x);
        hi = Math.max(hi, _p.x);
        bot = Math.min(bot, _p.y);
        up = Math.max(up, _p.y);
      }
      if (!Number.isFinite(lo)) return { lens: 1, sx: 0 };
      mid = (lo + hi) / 2;
      // the composition moves the picture by 2·shift in screen units: the car must fit after that move
      const kx = shiftX === null ? (hi - lo) / 2 / 0.86 : Math.max(hi / (0.9 - 2 * shiftX), -lo / (0.9 + 2 * shiftX));
      const k = Math.min(3.5, Math.max(kx, (up - bot) / 2 / (shiftX === null ? 0.7 : 0.8)));
      if (k < 1.01) break;
      const want = 1 + (k - 1) * fit;
      const back = 1 + (want - 1) * (1 - 0.8 * s.road);
      camera.position.sub(_t).multiplyScalar(back).add(_t);
      lens *= want / back;
    }
    return { lens, sx: shiftX === null ? (-mid / 2) * fit : shiftX };
  };
  const resize = () => {
    const box = canvas.parentElement ?? canvas;
    const w = Math.max(1, box.clientWidth);
    const h = Math.max(1, box.clientHeight);
    // pixel budget (~2.6 MP at full quality), then the dynamic scale that keeps frames on time
    const budget = Math.sqrt(2.6e6 / (w * h));
    renderer.setPixelRatio(Math.max(0.6, Math.min(window.devicePixelRatio || 1, T.dpr, budget) * resScale));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    distScale = Math.min(2.1, Math.max(1, 1.35 / camera.aspect));
    portrait = camera.aspect < 1;
    short = !portrait && h <= 500;
    camera.updateProjectionMatrix();
    buildComposer();
    composer?.setSize(w, h);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement ?? canvas);
  resize();

  // progress, smoothing, time
  let target = 0;
  let cur = 0;
  let manual: Partial<FilmState> | null = null;
  let mstate: FilmState | null = null;
  let orbit = { yaw: 0, pitch: 0 };
  let frameCb: Parameters<Film['onFrame']>[0] | undefined;
  let rolled = 0; // metres the car has travelled, for the wheels
  let lastCarZ = 0;
  let offset = 0;
  let frame = 0;
  let lastEnvKey = '';
  let lastNow = performance.now();
  let elapsed = 0;
  const slow = { sum: 0, n: 0 };

  let visible = true;
  const io = new IntersectionObserver((e) => (visible = e.some((x) => x.isIntersecting)));
  io.observe(canvas);

  const tmpV = new THREE.Vector3();
  const project: Projector = (v) => {
    tmpV.copy(v).applyMatrix4(rig.matrixWorld).project(camera);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    return { x: (tmpV.x * 0.5 + 0.5) * w, y: (-tmpV.y * 0.5 + 0.5) * h, visible: tmpV.z < 1 && Math.abs(tmpV.x) < 1.1 && Math.abs(tmpV.y) < 1.1 };
  };
  const anchor = (name: AnchorName) => {
    if (name === 'port') return project(car ? car.port.position : new THREE.Vector3());
    const fromCar = ['door', 'hood', 'roof', 'seats', 'wheel', 'glass', 'lights', 'cabin'];
    if (fromCar.includes(name)) return car ? project(car.anchor(name as Parameters<CarRig['anchor']>[0])) : { x: 0, y: 0, visible: false };
    return project(platform.anchor(name as Parameters<Powertrain['anchor']>[0]));
  };

  let raf = 0;
  let paused = false;
  let disposed = false;
  let lastRender = 0;
  const tick = () => {
    raf = requestAnimationFrame(tick);
    if (!visible || document.hidden || paused || !compiled) return;
    const now = performance.now();
    // lite mode: when the scroll has settled and nothing moves on its own, a few frames a second are enough
    const settled = Math.abs(target - cur) < 1e-4 && !manual;
    if (tier === 'low' && settled && now - lastRender < 220) return;
    const raw = Math.min(0.1, (now - lastNow) / 1000);
    lastNow = now;
    lastRender = now;
    renderFrame(raw);
  };
  const renderFrame = (raw: number) => {
    elapsed += raw;
    const t = elapsed;
    const k = opts.reducedMotion ? 1 : 1 - Math.exp(-raw * 5.5);
    cur += (target - cur) * k;
    if (Math.abs(target - cur) < 1e-5) cur = target;
    let s = filmState(cur, opts.socAt);
    if (manual) {
      // free-look: ease every value towards the requested state
      const mk = opts.reducedMotion ? 1 : 1 - Math.exp(-raw * 4);
      const want = { ...s, ...manual } as FilmState;
      if (!mstate) mstate = structuredClone(want);
      for (const key of Object.keys(want) as (keyof FilmState)[]) {
        const w = want[key];
        if (typeof w === 'number') (mstate as unknown as Record<string, number>)[key] = ((mstate[key] as number) ?? w) + (w - ((mstate[key] as number) ?? w)) * mk;
        else if (key !== 'cam') (mstate as unknown as Record<string, unknown>)[key] = w;
      }
      for (const f of ['pos', 'target'] as const) for (let i = 0; i < 3; i++) mstate.cam[f][i]! += (want.cam[f][i]! - mstate.cam[f][i]!) * mk;
      mstate.cam.fov += (want.cam.fov - mstate.cam.fov) * mk;
      mstate.cam.shift = want.cam.shift;
      mstate.cam.fit = want.cam.fit;
      s = mstate;
    }

    // camera (plus a little life: handheld drift in the studio, road shake when driving)
    const [px, py, pz] = s.cam.pos;
    const [tx, ty, tz] = s.cam.target;
    camera.position.set(px, py, pz);
    // phones: step back along the view line so the car stays in frame (measured); tablets: by the aspect
    const rtl = document.documentElement.dir === 'rtl' ? -1 : 1;
    let lens = 1;
    let fitSx = 0;
    if ((portrait || short) && !manual) ({ lens, sx: fitSx } = fitCar(s, tx, ty, tz, portrait ? null : (s.cam.shift?.[0] ?? 0) * rtl));
    else {
      const pull = 1 + (distScale - 1) * (s.cam.fit ?? 1);
      if (pull > 1.001) camera.position.sub(_t.set(tx, ty, tz)).multiplyScalar(pull).add(_t);
    }
    if (manual) {
      const off = camera.position.clone().sub(new THREE.Vector3(tx, ty, tz));
      off.applyAxisAngle(new THREE.Vector3(0, 1, 0), orbit.yaw);
      const len = off.length();
      const el = THREE.MathUtils.clamp(Math.asin(off.y / len) + orbit.pitch, 0.05, 1.4);
      const flat = Math.hypot(off.x, off.z) || 1;
      off.set((off.x / flat) * Math.cos(el) * len, Math.sin(el) * len, (off.z / flat) * Math.cos(el) * len);
      camera.position.set(tx, ty, tz).add(off);
      if (!opts.reducedMotion && !dragging) orbit.yaw += raw * 0.06;
    } else if (!opts.reducedMotion) {
      const drive = Math.min(1, s.speed / 110);
      camera.position.x += Math.sin(t * 0.31) * 0.03 + Math.sin(t * 23) * 0.004 * drive;
      camera.position.y += Math.sin(t * 0.23) * 0.02 + Math.sin(t * 31 + 1) * 0.003 * drive;
    }
    camera.lookAt(tx, ty, tz);
    // composition: move the car away from the text (landscape: sideways and vertically; portrait: vertically)
    // right-to-left languages put the text on the right: the car moves the other way
    const sx = portrait || short ? fitSx : (s.cam.shift?.[0] ?? 0) * rtl;
    const sy = (s.cam.shift?.[1] ?? 0) * (portrait ? 1.15 : 1);
    const vw = canvas.clientWidth || 1;
    const vh = canvas.clientHeight || 1;
    if (Math.abs(sx) > 1e-4 || Math.abs(sy) > 1e-4) camera.setViewOffset(vw, vh, -sx * vw, -sy * vh, vw, vh);
    else if (camera.view) camera.clearViewOffset();
    const fov = lens > 1.001 ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(s.cam.fov / 2)) * lens)) : s.cam.fov;
    if (Math.abs(camera.fov - fov) > 0.01 || camera.view) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    // car and platform
    const ms = s.speed / 3.6;
    offset += ms * raw;
    // the wheels roll with the ground under them: on the road the road moves under a car that stays
    // put; at the charging hub the floor is still and the car itself moves along z (both ways
    // when the visitor scrolls back)
    const step = s.hub > 0.5 ? s.carZ - lastCarZ : ms * raw;
    rolled += step;
    // wheel speed for the blur: the road speed, or at the hub how fast the car itself moves
    const wheelSpeed = s.hub > 0.5 ? Math.min(15, raw > 0 ? Math.abs(step) / raw : 0) : ms;
    lastCarZ = s.carZ;
    rig.position.z = s.carZ;
    if (car) {
      // clipping planes live in world space: follow the car when it moves; no scan = no clipping
      car.setScan(s.scanZ >= SCAN_FRONT - 1e-4 ? 1e3 : s.scanZ + s.carZ);
      car.setExplode(s.explode, s.lift);
      // the beams show from beside the car; seen head-on they would fill the lens with haze and hide the front
      const fromLamp = _t.set(camera.position.x, camera.position.y - 0.6, camera.position.z - s.carZ - 2.2);
      const headOn = THREE.MathUtils.smoothstep(fromLamp.z / (fromLamp.length() || 1), 0.55, 0.9);
      car.setHeadlights(s.headlights, t, THREE.MathUtils.clamp((camera.position.z - s.carZ - 1.6) / 2.5, 0, 1) * (1 - headOn));
      car.setPort(s.portOpen);
      car.roll(rolled, wheelSpeed);
    }
    const cutaway = Math.max(s.cellsGlow, s.driveFlow) * s.explode;
    platform.update({ explode: s.explode, packOpen: s.packOpen, cellsGlow: s.cellsGlow, driveFlow: s.driveFlow, chargeFlow: s.chargeFlow, soc: s.soc, cutaway, thermal: s.thermal ?? 0 }, t, raw, s.speed);
    airflow?.update(s.airflow, t);
    giant.update(s);
    env.update({ studio: s.studio, road: s.road, hub: s.hub, offset, carZ: s.carZ, focus: [tx, tz], headlights: s.headlights, lift: s.explode, scanZ: s.scanZ + s.carZ, laser: s.laser, plug: s.plug, soc: s.soc, chargeFlow: s.chargeFlow }, t);
    key.intensity = (1.5 * s.studio + 0.8 * s.road + 1.1 * s.hub) * s.reveal;
    rim.intensity = 1.6 * s.road + 0.6 * s.hub;
    // lamps stand every 40 m; the nearest pair is at z ∈ [-20, 20) relative to the car
    const lampZ = ((((20 - offset) % 40) + 40) % 40) - 20;
    lamps.forEach((l, i) => {
      l.position.set(i ? -5.9 : 5.9, 8.6, lampZ);
      l.intensity = 140 * s.road;
      l.visible = s.road > 0.01;
    });
    scene.environmentIntensity = (0.95 * s.studio + 1.45 * s.road + 1.0 * s.hub) * s.reveal;

    // reflections: re-render the light rigs when they change (every frame while lamps pass by)
    const envKey = `${s.studio.toFixed(2)}|${s.road.toFixed(2)}|${s.hub.toFixed(2)}`;
    const moving = s.road > 0.01 && s.speed > 1;
    if (envKey !== lastEnvKey || (moving && T.cubeEvery > 0 && frame % T.cubeEvery === 0)) {
      cubeCam.position.set(0, 0.6, s.carZ);
      cubeCam.update(renderer, env.envScene);
      lastEnvKey = envKey;
    }

    if (final) {
      final.uniforms.uTime!.value = t;
      final.uniforms.uBlack!.value = s.black;
    }
    // restrained on the night road: the headlights must light the road, not hide the car
    if (bloom) bloom.strength = (0.34 + 0.06 * s.road + 0.15 * s.laser) * (1 - 0.55 * s.packOpen);
    if (composer) composer.render();
    else renderer.render(scene, camera);
    frame++;
    if (car && !canvas.dataset.ready && frame > 1) canvas.dataset.ready = 'true';
    frameCb?.(s, anchor);

    // dynamic resolution: aim for 60 fps by scaling the render size, drop a tier only if that is not enough
    if (frame > 30 && !paused && !opts.fixedQuality) {
      slow.sum += raw;
      slow.n++;
      if (slow.n >= 45) {
        const avg = slow.sum / slow.n;
        slow.sum = slow.n = 0;
        if (avg > 1 / 50 && resScale > 0.62) {
          resScale = Math.max(0.6, resScale * 0.85);
          good = 0;
          resize();
        } else if (avg < 1 / 56) {
          if (++good >= 4 && resScale < 1) {
            resScale = Math.min(1, resScale * 1.1);
            good = 0;
            resize();
          }
        } else good = 0;
        if (avg > 1 / 28 && resScale <= 0.62 && tier !== 'low') setTier(tier === 'high' ? 'medium' : 'low');
      }
    }
  };
  let good = 0;
  raf = requestAnimationFrame(tick);

  const setTier = (q: Quality) => {
    tier = q;
    T = TIERS[q];
    resScale = 0.85;
    cubeRT.dispose();
    cubeRT = new THREE.WebGLCubeRenderTarget(T.cube, { type: THREE.HalfFloatType, generateMipmaps: false });
    cubeCam = new THREE.CubeCamera(0.1, 400, cubeRT);
    scene.environment = cubeRT.texture;
    lastEnvKey = '';
    resize();
    opts.onQualityDrop?.(q);
  };

  // free-look dragging (anatomy)
  let dragging = false;
  let last = { x: 0, y: 0 };
  const onDown = (e: PointerEvent) => {
    if (!manual) return;
    dragging = true;
    last = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!dragging) return;
    orbit.yaw -= (e.clientX - last.x) * 0.006;
    orbit.pitch = THREE.MathUtils.clamp(orbit.pitch + (e.clientY - last.y) * 0.004, -0.5, 0.9);
    last = { x: e.clientX, y: e.clientY };
  };
  const onUp = () => (dragging = false);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  const onLost = (e: Event) => {
    e.preventDefault();
    opts.onFail?.('The graphics context was lost.');
  };
  canvas.addEventListener('webglcontextlost', onLost);

  const ray = new THREE.Raycaster();
  return {
    canvas,
    ready,
    setProgress(p) {
      target = p;
    },
    snap() {
      cur = target;
    },
    debug: () => ({ scene, camera, three: THREE }),
    step(dt, frames = 1) {
      paused = true;
      for (let i = 0; i < frames; i++) renderFrame(dt);
    },
    setManual(st) {
      manual = st;
      if (!st) mstate = null;
    },
    onFrame(cb) {
      frameCb = cb;
    },
    quality: () => tier,
    pick(x, y) {
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera);
      for (const hit of ray.intersectObject(rig, true)) {
        const p = hit.object.userData.part as PartId | undefined;
        if (p) return p;
      }
      return undefined;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('webglcontextlost', onLost);
      car?.dispose();
      airflow?.dispose();
      giant.dispose();
      platform.dispose();
      env.dispose();
      cubeRT.dispose();
      composer?.dispose();
      renderer.dispose();
    },
  };
}
