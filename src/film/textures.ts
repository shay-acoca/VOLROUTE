/** Small procedural textures drawn on canvases: carbon weave, grain, the CCS2 inlet face, the charger screen. */
import * as THREE from 'three';

const canvas = (w: number, h = w) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
};

/** 2×2 twill carbon weave: colour and a matching normal map. */
export function carbonTextures(repeat = 18) {
  const n = 256;
  const cell = 32;
  const [c, x] = canvas(n);
  const [cn, xn] = canvas(n);
  x.fillStyle = '#050607';
  x.fillRect(0, 0, n, n);
  xn.fillStyle = 'rgb(128,128,255)';
  xn.fillRect(0, 0, n, n);
  for (let j = 0; j < n / cell; j++) {
    for (let i = 0; i < n / cell; i++) {
      const horiz = (i + j) % 4 < 2;
      const px = i * cell;
      const py = j * cell;
      const g = x.createLinearGradient(px, py, horiz ? px : px + cell, horiz ? py + cell : py);
      g.addColorStop(0, '#0b0d10');
      g.addColorStop(0.5, horiz ? '#2a2f36' : '#1a1e23');
      g.addColorStop(1, '#0b0d10');
      x.fillStyle = g;
      x.fillRect(px + 1, py + 1, cell - 2, cell - 2);
      // fibres
      x.globalAlpha = 0.18;
      x.strokeStyle = '#7d8794';
      for (let k = 3; k < cell - 2; k += 3) {
        x.beginPath();
        if (horiz) {
          x.moveTo(px + 2, py + k);
          x.lineTo(px + cell - 2, py + k);
        } else {
          x.moveTo(px + k, py + 2);
          x.lineTo(px + k, py + cell - 2);
        }
        x.stroke();
      }
      x.globalAlpha = 1;
      // normal: each tow bulges across its width
      const gn = xn.createLinearGradient(px, py, horiz ? px : px + cell, horiz ? py + cell : py);
      gn.addColorStop(0, horiz ? 'rgb(128,60,255)' : 'rgb(60,128,255)');
      gn.addColorStop(0.5, 'rgb(128,128,255)');
      gn.addColorStop(1, horiz ? 'rgb(128,196,255)' : 'rgb(196,128,255)');
      xn.fillStyle = gn;
      xn.fillRect(px, py, cell, cell);
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const normal = new THREE.CanvasTexture(cn);
  for (const t of [map, normal]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = 8;
  }
  return { map, normal };
}

/** Tileable value noise (grey), used for floor grain, asphalt and leather. */
export function noiseTexture(size = 256, scale = 1, seed = 7) {
  const [c, x] = canvas(size);
  const img = x.createImageData(size, size);
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const grid = new Float32Array(size * size).map(() => rnd());
  for (let y = 0; y < size; y++) {
    for (let i = 0; i < size; i++) {
      let v = 0;
      let amp = 0.5;
      let f = scale;
      for (let o = 0; o < 4; o++) {
        const gx = Math.floor(i / (size / (8 * f)));
        const gy = Math.floor(y / (size / (8 * f)));
        const cells = 8 * f;
        v += amp * grid[((gy % cells) * 97 + (gx % cells) * 31) % grid.length]!;
        amp *= 0.5;
        f *= 2;
      }
      v = v * 0.6 + rnd() * 0.4;
      const k = (y * size + i) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.round(v * 255);
      img.data[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Face of a CCS2 vehicle inlet: Type 2 AC pins above, two DC pins below. */
export function inletTexture() {
  const [c, x] = canvas(256);
  x.fillStyle = '#0a0b0d';
  x.fillRect(0, 0, 256, 256);
  const hole = (cx: number, cy: number, r: number) => {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, '#000');
    g.addColorStop(0.75, '#050505');
    g.addColorStop(1, '#3a3d42');
    x.fillStyle = g;
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#b8a26a';
    x.beginPath();
    x.arc(cx, cy, r * 0.35, 0, Math.PI * 2);
    x.fill();
  };
  x.fillStyle = '#16181c';
  x.beginPath();
  x.arc(128, 96, 74, Math.PI * 0.95, Math.PI * 2.05);
  x.lineTo(206, 120);
  x.arc(128, 120, 78, 0, Math.PI);
  x.fill();
  for (const [cx, cy, r] of [[128, 70, 13], [92, 92, 13], [164, 92, 13], [104, 128, 13], [152, 128, 13], [110, 48, 7], [146, 48, 7]] as const) hole(cx, cy, r);
  x.fillStyle = '#16181c';
  x.fillRect(60, 170, 136, 62);
  hole(96, 201, 22);
  hole(160, 201, 22);
  x.strokeStyle = '#3d7bff';
  x.lineWidth = 3;
  x.beginPath();
  x.arc(128, 128, 120, 0, Math.PI * 2);
  x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Charger screen, redrawn when the shown values change. */
export function screenTexture() {
  const [c, x] = canvas(256, 384);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  let last = '';
  const draw = (soc: number, kw: number, active: boolean) => {
    const key = `${Math.round(soc)}|${Math.round(kw)}|${active}`;
    if (key === last) return;
    last = key;
    x.fillStyle = '#04070c';
    x.fillRect(0, 0, 256, 384);
    x.fillStyle = '#7f93ad';
    x.font = '500 18px Helvetica, Arial, sans-serif';
    x.fillText('CCS2 · 180 kW', 24, 44);
    x.fillStyle = active ? '#ffffff' : '#56677d';
    x.font = '200 96px Helvetica, Arial, sans-serif';
    x.fillText(`${Math.round(soc)}`, 22, 170);
    x.font = '300 30px Helvetica, Arial, sans-serif';
    x.fillText('%', 22 + x.measureText(`${Math.round(soc)}`).width + 70, 170);
    x.fillStyle = '#1b2330';
    x.fillRect(24, 200, 208, 8);
    x.fillStyle = '#3d7bff';
    x.fillRect(24, 200, (208 * soc) / 100, 8);
    x.fillStyle = '#9fb3cc';
    x.font = '400 22px Helvetica, Arial, sans-serif';
    x.fillText(active ? `${Math.round(kw)} kW` : 'Ready', 24, 258);
    x.fillStyle = '#4c5d73';
    x.font = '400 14px Helvetica, Arial, sans-serif';
    x.fillText('Simulation · demo car', 24, 350);
    t.needsUpdate = true;
  };
  draw(12, 0, false);
  return { texture: t, draw };
}

/** Soft radial sprite for glows and light pools. */
export function glowTexture(color = '255,255,255') {
  const [c, x] = canvas(128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, `rgba(${color},1)`);
  g.addColorStop(0.25, `rgba(${color},0.45)`);
  g.addColorStop(1, `rgba(${color},0)`);
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
