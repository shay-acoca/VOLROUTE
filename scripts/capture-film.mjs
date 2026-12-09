/**
 * Renders one still per scene of the home film into public/film/ (WebP). The stills are shown
 * when WebGL is unavailable or the visitor prefers reduced motion, and while the 3D loads.
 *
 *   npm run build:app && npx vite preview --port 4318 &
 *   node scripts/capture-film.mjs http://localhost:4318
 *
 * Uses Playwright's Chromium (or CHROME_PATH). On a machine without a GPU it renders in software,
 * which is slow but gives the same picture.
 */
import { chromium } from '@playwright/test';
import sharp from 'sharp';
import fs from 'node:fs/promises';

const base = process.argv[2] ?? 'http://localhost:4318';
const OUT = 'public/film';
// [file, scene, local time]: the frame that best sums up each scene
const SHOTS = [
  ['00-start', 'intro', 0],
  ['01-intro', 'intro', 0.62],
  ['02-design', 'design', 0.34],
  ['03-xray', 'xray', 0.5],
  ['04-explode', 'explode', 0.6],
  ['05-battery', 'battery', 0.6],
  ['06-reassembly', 'reassembly', 0.95],
  ['07-motion', 'motion', 0.42],
  ['08-routing', 'routing', 0.1],
  ['09-powerup', 'powerup', 0.74],
  ['10-never', 'never', 0.47],
];

const env = { ...process.env };
const args = ['--ignore-gpu-blocklist'];
if (process.env.LAVAPIPE) {
  env.VK_ICD_FILENAMES = process.env.LAVAPIPE;
  delete env.VK_DRIVER_FILES;
  args.push('--use-angle=vulkan', '--disable-gpu-compositing');
}
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, env, args });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
await page.addInitScript(() => sessionStorage.setItem('voltroute:intro', '1'));
await page.goto(`${base}/?capture=clean&quality=high`);
await page.addStyleTag({ content: 'header, nav[aria-label="Main (mobile)"] { display: none !important; }' });
await page.waitForFunction(() => document.querySelector('[data-testid="ev3d"]')?.dataset.ready === 'true', null, { timeout: 180_000 });
await fs.mkdir(OUT, { recursive: true });
for (const [file, scene, local] of SHOTS) {
  await page.evaluate(([scene, local]) => {
    const f = window.__film;
    const el = document.getElementById('film');
    window.scrollTo(0, el.getBoundingClientRect().top + scrollY);
    f.setProgress(window.__filmAt(scene, local));
    f.snap();
    f.step(1 / 30, 4);
  }, [scene, local]);
  const png = await page.locator('[data-testid="ev3d"]').screenshot({ timeout: 120_000 });
  await sharp(png).webp({ quality: 78 }).toFile(`${OUT}/${file}.webp`);
  console.log('wrote', `${OUT}/${file}.webp`);
}
await browser.close();
