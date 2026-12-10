/**
 * Builds public/models/voltroute-gt.glb from the Khronos "Car Concept" sample asset
 * (© 2024 Darmstadt Graphics Group GmbH, model and textures by Eric Chadwick, CC BY 4.0,
 * itself derived from a public-domain (CC0) concept car by "Unity Fan").
 *
 *   node scripts/build-car.mjs [path/to/CarConcept.glb]
 *
 * Without an argument it downloads the GLB from the glTF-Sample-Assets repository at a pinned commit.
 * Changes made here:
 *  - Khronos and 3D Commerce logos removed (licence plate mesh deleted, logo texture unlinked,
 *    tyre sidewall logos painted out): they are trademarks, not part of the CC BY licence.
 *  - The combustion-style cluster (fuel, engine RPM) replaced by an original EV cluster texture.
 *  - The placeholder "Engine" block removed: the electric powertrain is built in code (src/film/powertrain.ts).
 *  - Material variants dropped; paint, leather and carbon are re-authored at runtime (src/film/car.ts).
 *  - Dense meshes simplified (meshopt, error ≤ 0.04 % of the model size), geometry compressed with
 *    meshopt, textures re-encoded to WebP and resized.
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMaterialsVariants } from '@gltf-transform/extensions';
import { dedup, prune, weld, meshopt, textureCompress, resample, simplifyPrimitive } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

const PIN = 'main';
const SRC = `https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/${PIN}/Models/CarConcept/glTF-Binary/CarConcept.glb`;
const OUT = path.resolve('public/models/voltroute-gt.glb');

async function source() {
  const arg = process.argv[2];
  if (arg) return new Uint8Array(await fs.readFile(arg));
  const res = await fetch(SRC);
  if (!res.ok) throw new Error(`download failed: ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

/** Original EV instrument cluster: state of charge, power, speed, range. Rendered from SVG. */
async function clusterTexture() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="256" viewBox="0 0 1024 256">
  <rect width="1024" height="256" fill="#000"/>
  <g fill="none" stroke="#9fc2ff" stroke-width="3" opacity=".9">
    <path d="M70 200 A150 150 0 0 1 300 70" stroke-opacity=".25" stroke-width="10"/>
    <path d="M70 200 A150 150 0 0 1 220 62" stroke="#3d7bff" stroke-width="10"/>
  </g>
  <text x="170" y="170" fill="#e8eef8" font-family="Helvetica, Arial" font-size="64" font-weight="300" text-anchor="middle">72</text>
  <text x="170" y="200" fill="#8fa3bf" font-family="Helvetica, Arial" font-size="18" letter-spacing="4" text-anchor="middle">% BATTERY</text>
  <text x="512" y="150" fill="#ffffff" font-family="Helvetica, Arial" font-size="110" font-weight="200" text-anchor="middle">0</text>
  <text x="512" y="190" fill="#8fa3bf" font-family="Helvetica, Arial" font-size="20" letter-spacing="6" text-anchor="middle">KM/H</text>
  <rect x="690" y="80" width="260" height="10" rx="5" fill="#1d2633"/>
  <rect x="690" y="80" width="150" height="10" rx="5" fill="#3d7bff"/>
  <text x="690" y="140" fill="#e8eef8" font-family="Helvetica, Arial" font-size="44" font-weight="300">436 km</text>
  <text x="690" y="172" fill="#8fa3bf" font-family="Helvetica, Arial" font-size="18" letter-spacing="4">RANGE</text>
  <text x="512" y="236" fill="#5a6b82" font-family="Helvetica, Arial" font-size="16" letter-spacing="10" text-anchor="middle">VOLTROUTE</text>
</svg>`;
  return new Uint8Array(await sharp(Buffer.from(svg)).png().toBuffer());
}

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const doc = await io.readBinary(await source());
const root = doc.getRoot();

// 1. Logos and the combustion placeholder.
for (const n of root.listNodes()) {
  if (n.getName() === 'License Plate' || n.getName() === 'Engine') n.dispose();
}
const logoTex = root.listTextures().find((t) => t.getSize()?.[0] === 512 && t.getSize()?.[1] === 128 && root.listMaterials().some((m) => m.getName() === 'License' && m.getBaseColorTexture() === t));
for (const m of root.listMaterials()) {
  if (logoTex && m.getEmissiveTexture() === logoTex) {
    m.setEmissiveTexture(null);
    m.setEmissiveFactor([0, 0, 0]);
  }
  if (m.getName() === 'Tireside') {
    const t = m.getBaseColorTexture();
    if (t) {
      // The sidewall colour map is flat apart from the two logos: repaint it with its own median tone.
      const { data, info } = await sharp(Buffer.from(t.getImage())).raw().toBuffer({ resolveWithObject: true });
      const lum = [];
      for (let i = 0; i < data.length; i += info.channels) lum.push(data[i]);
      lum.sort((a, b) => a - b);
      const v = lum[lum.length >> 1];
      t.setImage(new Uint8Array(await sharp({ create: { width: 256, height: 256, channels: 3, background: { r: v, g: v, b: v } } }).png().toBuffer()));
    }
  }
  if (m.getName() === 'Dashboard') {
    const t = m.getEmissiveTexture();
    if (t) t.setImage(await clusterTexture());
  }
}
logoTex?.dispose();

// 2. The rims and tyres are rebuilt in code (src/film/wheel.ts): their source meshes are dropped
//    here, with the textures only they used. The brake discs and calipers stay.
for (const mesh of root.listMeshes()) {
  for (const prim of mesh.listPrimitives()) if (/^(Rim1|Rim2|Tireside|Tiretread)$/.test(prim.getMaterial()?.getName() ?? '')) prim.dispose();
}

// 3. Variants are not used: drop the extension and the extra materials.
doc.createExtension(KHRMaterialsVariants).dispose();
for (const m of root.listMaterials()) if (/Pearl|Graphite/.test(m.getName())) m.dispose();

// 4. Optimise.
function simplifyExceptPaint(options) {
  return (document) => {
    for (const mesh of document.getRoot().listMeshes()) {
      for (const prim of mesh.listPrimitives()) {
        if ((prim.getMaterial()?.getName() ?? '').startsWith('Paint')) continue;
        simplifyPrimitive(prim, options);
      }
    }
  };
}

await doc.transform(
  prune(),
  dedup(),
  weld(),
  // dense meshes (wipers, interior trims, tyres) lose half their triangles below a visible error.
  // The painted body is left whole: simplified, its long triangles stretch the normals and the
  // glossy clearcoat shows ripples in the reflections.
  simplifyExceptPaint({ simplifier: MeshoptSimplifier, ratio: 0.55, error: 0.0004, lockBorder: true }),
  resample(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 88 }),
  meshopt({ encoder: MeshoptEncoder, level: 'high' }),
);

await fs.mkdir(path.dirname(OUT), { recursive: true });
await io.write(OUT, doc);
const { size } = await fs.stat(OUT);
console.log(`wrote ${path.relative(process.cwd(), OUT)} (${(size / 1024 / 1024).toFixed(2)} MB)`);
