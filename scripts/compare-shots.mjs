// Screenshots of the main screens, used to compare the live site with a new build.
// Usage: node scripts/compare-shots.mjs <base-url> <output-dir>
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [base, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const offline = process.env.OFFLINE === '1';

async function run(name, options) {
  const ctx = await browser.newContext(options);
  const page = await ctx.newPage();
  if (offline) await page.route(/openfreemap|project-osrm|photon|overpass|wikimedia|unsplash/, (r) => r.abort());
  await page.addInitScript(() => sessionStorage.setItem('voltroute:intro', '1'));
  const shot = async (file) => page.screenshot({ path: `${out}/${file}-${name}.jpg`, type: 'jpeg', quality: 85 });
  const open = async (path, wait = 1500) => {
    await page.goto(base + path, { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {});
    await page.waitForTimeout(wait);
  };
  await open('/', 2500);
  await shot('home');
  await page.evaluate(() => window.scrollTo(0, Math.round(window.innerHeight * 0.8)));
  await page.waitForTimeout(1500);
  await shot('home-next');
  await open('/garage');
  await page.getByTestId('load-demo').click().catch(() => {});
  for (const [file, path, wait] of [['dashboard', '/dashboard'], ['vehicles', '/vehicles'], ['assistant', '/ai'], ['home-charging', '/home-charging'], ['map', '/map', 6000]]) {
    await open(path, wait);
    await shot(file);
  }
  await ctx.close();
}

await run('desktop', { viewport: { width: 1440, height: 900 } });
await run('mobile', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await browser.close();
