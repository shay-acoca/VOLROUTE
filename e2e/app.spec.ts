import { expect, test, type Page } from '@playwright/test';

// Fictional test stations (fixtures only): a few around Tel Aviv and a corridor Jerusalem → Eilat.
const JLM = { lat: 31.7683, lon: 35.2137 };
const EILAT = { lat: 29.5577, lon: 34.9519 };
const corridor = [0.25, 0.45, 0.6, 0.75].map((f, i) => ({ id: `n9${i}`, name: `Route test station ${i + 1}`, lat: JLM.lat + (EILAT.lat - JLM.lat) * f, lon: JLM.lon + (EILAT.lon - JLM.lon) * f, sockets: [{ type: 'ccs2', count: 2, kw: 120 }] }));
const STATIONS = {
  source: 'Test fixture', licence: 'test', fetchedAt: '2026-12-08T00:00:00Z', count: 7,
  stations: [
    { id: 'n1', name: 'Fast test hub', operator: 'Test Op', lat: 32.09, lon: 34.79, sockets: [{ type: 'ccs2', count: 4, kw: 150 }], pricePerKwh: 2.1, priceText: '2.1 ILS/kWh' },
    { id: 'n2', name: 'AC test parking', operator: 'Other Op', lat: 32.086, lon: 34.782, sockets: [{ type: 'type2', count: 2, kw: 22 }] },
    { id: 'n3', name: 'CHAdeMO only test', lat: 32.0855, lon: 34.7819, sockets: [{ type: 'chademo', count: 1, kw: 50 }] },
    ...corridor,
  ],
};

async function offline(page: Page, withStations = true) {
  await page.route(/openfreemap|project-osrm|photon|overpass|mail\.ru|private\.coffee/, (r) => r.abort());
  await page.route('**/data/stations.json', (r) => (withStations ? r.fulfill({ json: STATIONS }) : r.fulfill({ status: 404, body: 'not found', contentType: 'text/plain' })));
  await page.route('**/video/intro.mp4', (r) => r.fulfill({ status: 404, body: '' }));
  // Photos come from Wikimedia Commons and Unsplash: not needed for behaviour tests.
  await page.route(/upload\.wikimedia\.org|images\.unsplash\.com/, (r) => r.abort());
  await page.addInitScript(() => sessionStorage.setItem('voltroute:intro', '1'));
}

async function chooseCar(page: Page, id = 'tesla-model-y-rwd-2022') {
  await page.goto('/vehicles');
  await page.locator('[data-testid="vehicle-card"]').filter({ has: page.locator(`a[href="/vehicles/${id}"]`) }).getByRole('button', { name: 'Set as my vehicle' }).click();
}

test('intro loader can be skipped and is shown only once per visit', async ({ page }) => {
  await page.route(/openfreemap|project-osrm|photon|overpass|wikimedia|unsplash/, (r) => r.abort());
  await page.goto('/');
  await page.getByTestId('intro').click();
  await expect(page.getByTestId('intro')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('intro')).toHaveCount(0);
});

test('home opens the map straight away, no film required', async ({ page }) => {
  await offline(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('VOLTROUTE AI');
  await expect(page.getByRole('link', { name: 'Explore Electric Vehicles' })).toBeVisible();
  await page.getByTestId('find-charger').click();
  await expect(page).toHaveURL(/\/map$/);
  await expect(page.getByTestId('station-row').first()).toBeVisible({ timeout: 15_000 });
});

test('film: skip, lite mode, and the last scene leads into the app', async ({ page }) => {
  await offline(page);
  await page.goto('/');
  await expect(page.getByTestId('ev3d')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await expect(page.getByTestId('film-attribution').first()).toContainText('CC BY 4.0');
  const lite = page.getByTestId('lite-toggle');
  const before = await lite.getAttribute('aria-pressed');
  await lite.click();
  await expect(lite).toHaveAttribute('aria-pressed', before === 'true' ? 'false' : 'true');
  await lite.click();
  await expect(lite).toHaveAttribute('aria-pressed', before ?? 'false');
  // the end of the film: the dashboard call to action
  await page.evaluate(() => {
    const el = document.getElementById('film')!;
    window.scrollTo(0, el.offsetTop + el.offsetHeight - innerHeight - 2);
  });
  const cta = page.getByTestId('cta-explore');
  await expect(cta).toBeVisible({ timeout: 10_000 });
  await expect(cta).toHaveAttribute('href', '/dashboard');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByTestId('skip-film').click();
  await expect(page.getByTestId('quick-start')).toBeInViewport({ timeout: 10_000 });
});

test('film: four wheels, round and true on their axles, standing on the road', async ({ page }) => {
  await offline(page);
  await page.goto('/?capture=clean&quality=low');
  await expect(page.getByTestId('ev3d')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  const wheels = await page.evaluate(() => {
    type Three = typeof import('three');
    const { scene, three: T } = (window as unknown as { __film: { debug(): { scene: import('three').Scene; three: Three } } }).__film.debug();
    scene.updateMatrixWorld(true);
    return ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'].map((n) => {
      const spin = scene.getObjectByName(`${n}Spin`)!;
      const inv = spin.matrixWorld.clone().invert();
      const axle = new T.Vector3(1, 0, 0).transformDirection(spin.matrixWorld);
      let crownMin = Infinity, crownMax = 0, count = 0, ground = Infinity, sourceParts = 0;
      const box = new T.Box3();
      const v = new T.Vector3();
      scene.getObjectByName(n)!.traverse((o) => {
        const m = o as import('three').Mesh;
        if (!m.isMesh) return;
        if (/^(Rim1|Tireside|Tiretread)$/.test((m.material as import('three').Material).name)) sourceParts++;
        if (!m.userData.tyre) return;
        const pos = m.geometry.attributes.position!;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          ground = Math.min(ground, v.y);
          v.applyMatrix4(inv);
          const r = Math.hypot(v.y, v.z);
          if (Math.abs(v.x) < 0.05) { crownMin = Math.min(crownMin, r); crownMax = Math.max(crownMax, r); }
          box.expandByPoint(v);
          count++;
        }
      });
      // the tyre's outline, seen along the axle, must be centred on it
      const c = box.getCenter(new T.Vector3());
      return { n, axle: Math.abs(axle.x), roundness: crownMax - crownMin, offset: Math.hypot(c.y, c.z), ground, sourceParts, count };
    });
  });
  for (const w of wheels) {
    expect(w.count, w.n).toBeGreaterThan(1000); // the lathe-turned tyre, not the 36-sided source one
    expect(w.sourceParts, w.n).toBe(0);
    expect(w.axle, `${w.n} axle along x`).toBeGreaterThan(0.9999);
    expect(w.roundness, `${w.n} crown is round`).toBeLessThan(0.0015);
    expect(w.offset, `${w.n} centred on its axle`).toBeLessThan(0.001);
    expect(Math.abs(w.ground), `${w.n} on the road`).toBeLessThan(0.01);
  }
});

test('film: sound switch, and the launch demo after the film answers a press and hold', async ({ page }) => {
  await offline(page);
  await page.goto('/');
  const sound = page.getByTestId('sound-toggle');
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  // the volume appears while the sound is on, and both are kept in this browser
  const volume = page.getByTestId('sound-volume');
  await volume.fill('40');
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('voltroute:sound') ?? '{}'))).toEqual({ on: true, volume: 0.4 });
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await expect(volume).toHaveCount(0);
  const hold = page.getByTestId('launch-hold');
  await hold.scrollIntoViewIfNeeded();
  const box = (await hold.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(hold).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => Number(await page.getByTestId('launch').locator('svg + div span').first().textContent()), { timeout: 8000 }).toBeGreaterThan(20);
  await expect(page.getByTestId('launch-power')).toHaveText(/^\+\d+ kW$/);
  await page.mouse.up();
  await expect(hold).toHaveAttribute('aria-pressed', 'false');
  // letting go brakes: the motors recover energy (negative power) until the car stops
  await expect(page.getByTestId('launch-power')).toHaveAttribute('data-regen', '1');
});

test('film: with reduced motion the film shows stills instead of 3D', async ({ page }) => {
  await offline(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByTestId('film-stills')).toBeAttached();
  await expect(page.getByTestId('ev3d')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('VOLTROUTE AI');
});

test('charging map ranks compatible stations, explains them and never lists an incompatible one', async ({ page }) => {
  await offline(page);
  await chooseCar(page);
  await page.goto('/map');
  const rows = page.getByTestId('station-row');
  await expect(rows.first()).toBeVisible();
  await expect(page.getByText('CHAdeMO only test')).toHaveCount(0);
  await page.getByRole('tab', { name: 'Fastest compatible' }).click();
  await expect(rows.first()).toContainText('Fast test hub');
  await expect(rows.first()).toContainText('kW');
  await expect(rows.first()).toContainText('%');
  await page.getByRole('tab', { name: 'Lowest known price' }).click();
  await expect(rows).toHaveCount(1);
  await rows.first().click();
  const card = page.getByTestId('station-card');
  await expect(card).toContainText('CCS2 fast charging matches this car');
  await expect(card.getByRole('link', { name: /Waze/ })).toHaveAttribute('href', /waze\.com\/ul\?ll=32\.09,34\.79/);
  await expect(card).toContainText('Availability unknown');
  await expect(card).toContainText('OpenStreetMap');
  await card.getByRole('button', { name: /Favorite/ }).click();
  await expect(card.getByRole('button', { name: /Favorite/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('tiles could not be loaded').or(page.getByText('needs WebGL'))).toBeVisible();
});

test('3D: the home tour renders the car and each anatomy system can be opened', async ({ page }) => {
  await offline(page);
  await page.goto('/');
  await expect(page.getByTestId('ev3d')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  await expect(page.getByTestId('film-attribution').first()).toContainText('Eric Chadwick');
  await page.goto('/anatomy');
  await expect(page.getByTestId('ev3d')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  await page.getByTestId('part-motor').click();
  await expect(page.getByTestId('part-motor')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Electric Motor' })).toBeInViewport();
});

test('network failure shows a clear error with retry, not a blank page', async ({ page }) => {
  await offline(page, false);
  await page.goto('/map');
  await expect(page.getByRole('alert')).toContainText('could not be loaded');
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
});

test('vehicle catalogue compares versions and sets my vehicle', async ({ page }) => {
  await offline(page);
  await page.goto('/vehicles');
  const cards = page.getByTestId('vehicle-card');
  await cards.nth(0).getByText('Compare').click();
  await cards.nth(4).getByText('Compare').click();
  await expect(page.getByRole('region', { name: 'Vehicle comparison' })).toContainText('Usable battery');
  await cards.nth(0).getByRole('button', { name: 'Set as my vehicle' }).click();
  await expect(page.getByRole('link', { name: 'Tesla Model Y' }).first()).toBeVisible();
});

test('route planner Jerusalem → Eilat gives stops and an honest estimate', async ({ page }) => {
  await offline(page);
  await chooseCar(page);
  await page.goto('/route?from=jerusalem&to=eilat');
  await page.getByTestId('plan-trip').click();
  const r = page.getByTestId('plan-result');
  await expect(r).toContainText('straight-line estimate');
  await expect(r).toContainText('Stop 1: Route test station');
  await expect(r).toContainText('Altitude change -770 m');
  await expect(r.getByRole('img', { name: /Battery level along the trip/ })).toBeVisible();
});

test('home charging studio, care, garage demo, dashboard and Volt AI work together', async ({ page }) => {
  await offline(page);
  await page.goto('/garage');
  await page.getByTestId('load-demo').click();
  await expect(page.getByRole('status').first()).toContainText('Demo data');
  await page.goto('/home-charging');
  await expect(page.getByTestId('home-advice')).toContainText('is enough for you');
  await page.getByRole('radio', { name: 'Modern villa' }).click();
  await page.getByLabel(/Compare Wallbox/).check();
  await page.getByLabel(/Compare Tesla/).check();
  await expect(page.getByRole('region', { name: 'Charger comparison' })).toBeVisible();
  await page.goto('/care');
  await expect(page.getByTestId('care-item')).toHaveCount(14);
  await expect(page.getByText('Due now').first()).toBeVisible();
  await page.getByTestId('part-tyres').click();
  await expect(page.getByTestId('care-item')).toHaveCount(2);
  await expect(page.getByText('Routine care').first()).toBeVisible();
  await page.goto('/dashboard');
  await expect(page.getByText('Spent this month')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Bar chart of recent charges' })).toBeVisible();
  await page.goto('/ai');
  await page.getByTestId('ask-input').fill('How do I protect my battery in summer?');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByTestId('chat')).toContainText('shade');
  await page.goto('/battery');
  await expect(page.getByText('SOH').first()).toBeVisible();
  await expect(page.getByText('Not available').first()).toBeVisible();
  await expect(page.getByText('Energy charged')).toBeVisible();
  await page.getByTestId('save-scenario').click();
  await expect(page.getByLabel('Scenario comparison')).toContainText('A · ');
});

test('V2: quick start, dashboard cockpit, matcher, AI limits and connector filter', async ({ page }) => {
  await offline(page);
  await page.goto('/');
  const qs = page.getByTestId('quick-start');
  await expect(qs).toContainText('Choose your car to start');
  await qs.getByLabel('My vehicle').selectOption('tesla-model-y-rwd-2022');
  await expect(page.getByTestId('range-estimate')).toContainText('km');
  await page.getByTestId('soc-slider').fill('30');
  await expect(qs.getByRole('img', { name: 'Battery 30%' })).toBeVisible();
  await page.getByTestId('cta-in-reach').click();
  await expect(page).toHaveURL(/\/map\?soc=30/);
  // software WebGL in CI: leaving the home film can take a moment
  await expect(page.getByTestId('station-row').first()).toBeVisible({ timeout: 15_000 });
  await page.getByText('Filters').click();
  await page.getByTestId('connector-filter').selectOption('type2');
  await expect(page.getByTestId('station-row').first()).toContainText('AC test parking');
  await expect(page.getByTestId('station-row').filter({ hasText: 'Fast test hub' })).toHaveCount(0);

  await page.goto('/dashboard');
  await expect(page.getByTestId('data-legend')).toBeVisible();
  const next = page.getByTestId('next-charger');
  await expect(next).toContainText('Fast test hub');
  await expect(next).toContainText('To 80 %');
  await page.getByTestId('route-card').getByLabel('To').selectOption('eilat');
  await expect(page.getByTestId('trip-verdict')).toContainText('charging stop');

  await page.goto('/vehicles');
  await expect(page.getByTestId('match')).toHaveCount(3);
  await page.goto('/ai');
  await expect(page.getByTestId('ai-limits')).toContainText('Not connected to your car');
  await page.getByTestId('topics').getByRole('button', { name: 'Battery care' }).click();
  await expect(page.getByTestId('chat')).toContainText('shade');
});

test('Volt AI answers the French questions locally', async ({ page }) => {
  await offline(page);
  await chooseCar(page);
  await page.goto('/ai');
  await page.getByTestId('ask-input').fill('Puis-je atteindre Eilat ?');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByTestId('chat')).toContainText('Eilat');
  await expect(page.getByTestId('chat').getByRole('link', { name: /Route Planner/ })).toHaveAttribute('href', '/route?from=jerusalem&to=eilat');
});

test('recruiter demo tour walks through the 8 steps', async ({ page }) => {
  await offline(page);
  await page.goto('/');
  await page.getByRole('button', { name: /Demo tour/ }).first().click();
  const tour = page.getByTestId('demo-tour');
  await expect(tour).toContainText('1/8');
  for (let i = 2; i <= 8; i++) {
    await tour.getByRole('button', { name: 'Next' }).click();
    await expect(tour).toContainText(`${i}/8`);
  }
  await expect(page).toHaveURL(/dashboard/);
});

test('Hebrew and Arabic switch the layout to right-to-left', async ({ page }) => {
  await offline(page);
  await page.goto('/');
  await page.getByLabel('Language').selectOption('he');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByTestId('find-charger')).toHaveText('מצא עמדת טעינה');
  await page.getByLabel('Language').selectOption('ar');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await page.getByLabel('Language').selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
});

for (const path of ['/', '/map', '/vehicles', '/route', '/home-charging', '/home-charging/visualizer', '/battery', '/care', '/ai', '/garage', '/dashboard', '/anatomy', '/credits']) {
  test(`${path} fits a phone screen @mobile`, async ({ page }) => {
    await offline(page);
    await page.goto(path);
    await expect(page.locator('main')).toBeVisible();
    // against the screen width: a phone browser widens its layout to fit an overflow, so innerWidth would hide it
    const width = page.viewportSize()!.width;
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(overflow - width).toBeLessThanOrEqual(1);
    await expect(page.getByRole('navigation', { name: 'Main (mobile)' })).toBeVisible();
  });
}

test.describe('first visit from a French browser', () => {
  test.use({ locale: 'fr-FR' });
  test('opens in French, so car terms are not machine-translated', async ({ page }) => {
    await page.goto('/map');
    await expect.poll(() => page.evaluate(() => document.documentElement.lang)).toBe('fr');
    await expect(page.getByRole('link', { name: 'Trouver une borne' }).first()).toBeVisible();
  });
});
