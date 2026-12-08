/** WebGL stage for the 3D car: renderer, lights, camera moves, x-ray view, part focus and picking. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildCar, PART_IDS, type PartId } from './car';
import { PART_VIEWS, type Flow, type Vec3 } from './path';

export type { PartId };

export interface StageFrame {
  cam: Vec3;
  target: Vec3;
  xray: number;
  port: number;
  flow: Flow;
}

export interface Stage {
  /** Scroll-driven frame (home tour). */
  setFrame(f: StageFrame): void;
  /** Frame one system and highlight it (anatomy). */
  showPart(part: PartId | 'none'): void;
  setSoc(soc: number): void;
  onPick(cb: (part: PartId) => void): void;
  dispose(): void;
}

const HIGHLIGHT = new THREE.Color('#3984FF');

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(57,132,255,0.55)');
  g.addColorStop(0.6, 'rgba(57,132,255,0.12)');
  g.addColorStop(1, 'rgba(57,132,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** True on software WebGL (no GPU: virtual machines, CI): the stage then trades antialiasing, shadows and resolution for frame rate. */
function softwareGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|softpipe|software/i.test(name);
  } catch {
    return false;
  }
}

export function createStage(canvas: HTMLCanvasElement, opts: { reducedMotion: boolean; interactive: boolean }): Stage {
  const software = softwareGL();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !software, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(software ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !software;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.85;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

  const key = new THREE.DirectionalLight('#ffffff', 2.4);
  key.position.set(5, 8, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
  key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#7fb0ff', 1.4);
  rim.position.set(-6, 3, -5);
  scene.add(rim);
  scene.add(new THREE.HemisphereLight('#cfe0ff', '#080a0c', 0.35));

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.45 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const glowTex = glowTexture();
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.4), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.002;
  scene.add(glow);
  const grid = new THREE.PolarGridHelper(6, 12, 6, 64, '#3984FF', '#3984FF');
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.08;
  grid.position.y = 0.001;
  scene.add(grid);

  const car = buildCar();
  scene.add(car.root);

  // Highlight state: emissive on the focused part's standard materials.
  const own = new Map<THREE.Mesh, THREE.Material>();
  car.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && o.userData.part && (mesh.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
      const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
      mesh.material = mat;
      own.set(mesh, mat);
    }
  });
  const baseEmissive = new Map<THREE.Material, { c: THREE.Color; i: number }>();
  for (const mat of own.values()) {
    const m = mat as THREE.MeshStandardMaterial;
    baseEmissive.set(m, { c: m.emissive.clone(), i: m.emissiveIntensity });
  }
  let focus: PartId | 'none' = 'none';
  const applyFocus = (t: number) => {
    for (const [mesh, mat] of own) {
      const m = mat as THREE.MeshStandardMaterial;
      const b = baseEmissive.get(m)!;
      if (focus !== 'none' && mesh.userData.part === focus) {
        m.emissive.copy(HIGHLIGHT);
        m.emissiveIntensity = 0.45 + (opts.reducedMotion ? 0.2 : 0.25 * Math.sin(t * 3.2));
      } else {
        m.emissive.copy(b.c);
        m.emissiveIntensity = b.i;
      }
    }
  };

  // Current and wanted views
  const want = { cam: new THREE.Vector3(5.4, 1.55, 4.3), target: new THREE.Vector3(0.2, 0.72, 0), xray: 0, port: 0, flow: 'none' as Flow };
  const cur = { cam: want.cam.clone(), target: want.target.clone(), xray: 0, port: 0 };
  let yaw = 0;
  let pitch = 0;
  let dragging = false;

  const setFlow = (f: Flow) => {
    for (const d of car.flows.drive) d.mesh.visible = f === 'drive' || f === 'regen';
    for (const c of car.flows.charge) c.mesh.visible = f === 'charge';
    want.flow = f;
  };

  const applyShell = (x: number) => {
    const { paint, glass, edges } = car.shell;
    paint.opacity = 1 - 0.9 * x;
    glass.opacity = 0.94 - 0.88 * x;
    paint.depthWrite = glass.depthWrite = x < 0.05;
    edges.opacity = 0.55 * x;
  };

  // Size
  let distScale = 1;
  const resize = () => {
    const box = canvas.parentElement ?? canvas;
    const w = Math.max(1, box.clientWidth);
    const h = Math.max(1, box.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Step back on narrow screens so the whole car stays in frame.
    distScale = Math.min(2.2, Math.max(1, 1.3 / camera.aspect));
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas.parentElement ?? canvas);
  resize();

  // Loop, only while visible
  let visible = true;
  const io = new IntersectionObserver((e) => (visible = e.some((x) => x.isIntersecting)));
  io.observe(canvas);
  const clock = new THREE.Clock();
  let raf = 0;
  let first = true;
  const tmp = new THREE.Vector3();
  const tick = () => {
    raf = requestAnimationFrame(tick);
    if (!visible || document.hidden) return;
    const raw = Math.min(0.25, clock.getDelta());
    const dt = Math.min(0.05, raw);
    const t = clock.elapsedTime;
    // Easing uses the real frame time so slow devices still settle on the requested view.
    const k = opts.reducedMotion ? 1 : 1 - Math.exp(-raw * 5);
    cur.cam.lerp(want.cam, k);
    cur.target.lerp(want.target, k);
    cur.xray += (want.xray - cur.xray) * k;
    cur.port += (want.port - cur.port) * k;
    if (opts.interactive && !dragging && !opts.reducedMotion) yaw += dt * 0.08;
    // Orbit offset around the target (drag on the anatomy page, slow turn otherwise).
    tmp.copy(cur.cam).sub(cur.target).multiplyScalar(distScale);
    tmp.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const len = tmp.length();
    const elev = Math.min(1.45, Math.max(0.03, Math.asin(tmp.y / len) + pitch));
    const flat = Math.hypot(tmp.x, tmp.z) || 1;
    tmp.set((tmp.x / flat) * Math.cos(elev) * len, Math.sin(elev) * len, (tmp.z / flat) * Math.cos(elev) * len);
    camera.position.copy(cur.target).add(tmp);
    camera.lookAt(cur.target);

    applyShell(cur.xray);
    car.portFlap.rotation.y = -1.7 * cur.port;
    car.portGlow.emissiveIntensity = 2.2 * cur.port;
    if (!opts.reducedMotion) {
      const speed = want.flow === 'regen' ? -1.2 : 1.2;
      for (const f of [...car.flows.drive, ...car.flows.charge]) if (f.mesh.visible) f.tex.offset.x -= dt * speed;
      if (want.flow === 'drive' || want.flow === 'regen') for (const w of car.wheels) w.rotation.z -= dt * 4;
    }
    applyFocus(t);
    renderer.render(scene, camera);
    if (first) {
      first = false;
      canvas.dataset.ready = 'true';
    }
  };
  raf = requestAnimationFrame(tick);

  // Picking and dragging
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let pickCb: ((p: PartId) => void) | undefined;
  const partAt = (e: PointerEvent): PartId | undefined => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    for (const hit of ray.intersectObject(car.root, true)) {
      const p = hit.object.userData.part as PartId | undefined;
      if (p && PART_IDS.includes(p)) return p;
    }
    return undefined;
  };
  let down: { x: number; y: number; moved: number } | null = null;
  const onDown = (e: PointerEvent) => {
    if (!opts.interactive) return;
    down = { x: e.clientX, y: e.clientY, moved: 0 };
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!opts.interactive) return;
    if (down) {
      const dx = e.clientX - down.x;
      const dy = e.clientY - down.y;
      down.moved += Math.abs(dx) + Math.abs(dy);
      down.x = e.clientX;
      down.y = e.clientY;
      yaw -= dx * 0.006;
      pitch = Math.min(0.9, Math.max(-0.5, pitch + dy * 0.004));
      return;
    }
    canvas.style.cursor = partAt(e) ? 'pointer' : 'grab';
  };
  const onUp = (e: PointerEvent) => {
    if (!down) return;
    const click = down.moved < 6;
    down = null;
    dragging = false;
    if (click) {
      const p = partAt(e);
      if (p) pickCb?.(p);
    }
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  if (opts.interactive) canvas.style.touchAction = 'pan-y';

  return {
    setFrame(f) {
      want.cam.set(...f.cam);
      want.target.set(...f.target);
      want.xray = f.xray;
      want.port = f.port;
      setFlow(f.flow);
    },
    showPart(part) {
      const v = PART_VIEWS[part] ?? PART_VIEWS.none!;
      focus = part;
      want.cam.set(...v.cam);
      want.target.set(...v.target);
      want.xray = part === 'none' ? 0 : 0.85;
      want.port = part === 'charging' ? 1 : 0;
      setFlow(v.flow);
      yaw = 0;
      pitch = 0;
    },
    setSoc: (soc) => car.setSoc(soc),
    onPick(cb) {
      pickCb = cb;
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const mat of mats) {
          (mat as THREE.MeshBasicMaterial).map?.dispose();
          mat.dispose();
        }
      });
      glowTex.dispose();
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
