import * as THREE from 'three';
import type { FilmState } from './timeline';

/**
 * The wind tunnel's giant figure: the wind speed while it rises, then the drag coefficient once it
 * is measured. It stands behind the car, so the body cuts across the digits, and the floor reflects it.
 * Drawn into a canvas texture that is redrawn only when the text changes.
 */
export function buildGiant(cd: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0, color: new THREE.Color(0.78, 0.78, 0.76) });
  // seen from the side the camera takes in the design scene (+x), standing behind the car
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 3.22), mat);
  mesh.rotation.y = Math.PI / 2;
  mesh.position.set(-2.9, 1.49, 0.55);
  mesh.renderOrder = -1;
  mesh.visible = false;

  let shown = '';
  let fontReady = false;
  const draw = (text: string) => {
    shown = text;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `200 700px "Anybody Variable", "Inter Variable", sans-serif`;
    // the wide cut of the display face where the browser supports it
    (ctx as CanvasRenderingContext2D & { fontStretch?: string }).fontStretch = 'semi-expanded';
    ctx.fillText(text, canvas.width / 2, canvas.height - 40);
    tex.needsUpdate = true;
  };
  document.fonts?.load('200 100px "Anybody Variable"').then(() => {
    fontReady = true;
    if (shown) draw(shown);
  }, () => {});

  return {
    mesh,
    update(s: FilmState) {
      // one figure fades out as the other comes in
      const a = s.tunnel * Math.abs(1 - 2 * s.measure);
      mesh.visible = a > 0.003;
      mat.opacity = a * 0.92;
      if (!mesh.visible) return;
      const text = s.measure < 0.5 ? String(Math.round(s.wind)).padStart(3, '0') : cd;
      if (text !== shown || (!fontReady && !shown)) draw(text);
    },
    dispose() {
      tex.dispose();
      mat.dispose();
      mesh.geometry.dispose();
    },
  };
}
