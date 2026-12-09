/**
 * Renders a short trailer of the home film frame by frame through the capture mode, so the result is
 * smooth even on a machine without a GPU, then encodes it (MP4, WebM and a WebP poster) with FFmpeg.
 * Used for the demo videos of the portfolio.
 *
 *   npm run build:app && npx vite preview --port 4318 &
 *   node scripts/render-trailer.mjs http://localhost:4318 desktop out/   (or mobile)
 *
 * Uses Playwright's Chromium (or CHROME_PATH); LAVAPIPE=<icd.json> renders with Mesa's Vulkan driver.
 */
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';

const [base = 'http://localhost:4318', kind = 'desktop', OUT = 'out', fpsArg] = process.argv.slice(2);
const FPS = Number(fpsArg || 30);
const SIZES = {
  desktop: { viewport: { width: 1280, height: 800 }, scale: 1, out: 1280 },
  mobile: { viewport: { width: 390, height: 844 }, scale: 2, out: 390 },
};
const size = SIZES[kind];
// [scene, from, to, seconds]: one move per scene, hard cuts between them
const SEGMENTS = {
  desktop: [
    ['intro', 0.3, 0.78, 1.6],
    ['design', 0.12, 0.5, 1.4],
    ['xray', 0.12, 0.72, 1.7],
    ['explode', 0.25, 0.8, 1.7],
    ['battery', 0.3, 0.68, 1.3],
    ['motion', 0.18, 0.55, 1.4],
    ['powerup', 0.4, 0.86, 1.5],
  ],
  mobile: [
    ['intro', 0.35, 0.75, 1.4],
    ['xray', 0.15, 0.7, 1.6],
    ['explode', 0.3, 0.8, 1.6],
    ['battery', 0.3, 0.65, 1.2],
    ['motion', 0.2, 0.55, 1.3],
    ['powerup', 0.45, 0.86, 1.5],
  ],
}[kind];

const frames = `${OUT}/frames-${kind}`;
await fs.rm(frames, { recursive: true, force: true });
await fs.mkdir(OUT, { recursive: true });
await fs.mkdir(frames, { recursive: true });

const env = { ...process.env };
const args = ['--ignore-gpu-blocklist'];
if (process.env.LAVAPIPE) {
  env.VK_ICD_FILENAMES = process.env.LAVAPIPE;
  delete env.VK_DRIVER_FILES;
  args.push('--use-angle=vulkan', '--disable-gpu-compositing');
}
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, env, args });
const mobile = kind === 'mobile';
const page = await browser.newPage({ viewport: size.viewport, deviceScaleFactor: size.scale, hasTouch: mobile, isMobile: mobile });
await page.addInitScript(() => sessionStorage.setItem('voltroute:intro', '1'));
await page.route(/openfreemap|router\.project-osrm|overpass/, (r) => r.abort());
await page.goto(`${base}/?capture&quality=high`);
await page.waitForFunction(() => document.querySelector('[data-testid="ev3d"]')?.dataset.ready === 'true', null, { timeout: 240_000 });
await page.evaluate(() => document.fonts.ready);

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
let n = 0;
const t0 = Date.now();
for (const [scene, from, to, secs] of SEGMENTS) {
  const count = Math.round(secs * FPS);
  for (let i = 0; i < count; i++) {
    const local = from + (to - from) * ease(count === 1 ? 0 : i / (count - 1));
    await page.evaluate(
      ([scene, local, first, fps]) => {
        const f = window.__film;
        const el = document.getElementById('film');
        const top = el.getBoundingClientRect().top + scrollY;
        const p = window.__filmAt(scene, local);
        window.scrollTo(0, top + p * (el.offsetHeight - innerHeight));
        f.setProgress(p);
        f.snap();
        // after a cut, two extra frames let reflections and trails catch up
        f.step(1 / fps, first ? 3 : 1);
        return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      },
      [scene, local, i === 0, FPS],
    );
    await page.screenshot({ path: `${frames}/${String(n).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, timeout: 120_000 });
    n++;
    if (n % 30 === 0) console.log(`${n} frames, ${((Date.now() - t0) / n / 1000).toFixed(2)} s/frame`);
  }
}
await browser.close();

const name = `${OUT}/voltroute-${kind}`;
const vf = `scale=${size.out}:-2:flags=lanczos`;
const input = ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${frames}/%04d.jpg`, '-vf', vf, '-an', '-r', '30'];
execFileSync('ffmpeg', [...input, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '25', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${name}.mp4`]);
execFileSync('ffmpeg', [...input, '-c:v', 'libvpx-vp9', '-crf', '43', '-b:v', '0', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '4', `${name}.webm`]);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '0.2', '-i', `${name}.mp4`, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '78', `${name}.webp`]);
const duration = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', `${name}.mp4`]).toString().trim());
console.log(JSON.stringify({ kind, frames: n, duration }));
