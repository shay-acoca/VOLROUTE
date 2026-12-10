import { expect, test, type Page } from '@playwright/test';

/**
 * Responsive regression suite: every page at phone, tablet and desktop widths, in portrait and
 * landscape. It checks for horizontal overflow (measured against the screen width: a phone browser
 * widens its layout to fit an overflow, so window.innerWidth would hide it), controls smaller than a
 * 44 px touch target, script errors, broken images, and the phone menu, map sheet and assistant.
 * Chromium emulation with software WebGL: no real device is involved.
 */

const STATIONS = {
  source: 'Test fixture', licence: 'test', fetchedAt: '2026-12-08T00:00:00Z', count: 3,
  stations: [
    { id: 'n1', name: 'Fast test hub with a rather long station name', operator: 'Test Op', lat: 32.09, lon: 34.79, sockets: [{ type: 'ccs2', count: 4, kw: 150 }], pricePerKwh: 2.1, priceText: '2.1 ILS/kWh' },
    { id: 'n2', name: 'AC test parking', operator: 'Other Op', lat: 32.086, lon: 34.782, sockets: [{ type: 'type2', count: 2, kw: 22 }] },
    { id: 'n3', name: 'CHAdeMO only test', lat: 32.0855, lon: 34.7819, sockets: [{ type: 'chademo', count: 1, kw: 50 }] },
  ],
};

const ROUTES = ['/', '/map', '/vehicles', '/vehicles/tesla-model-y-rwd-2022', '/route', '/home-charging', '/home-charging/visualizer', '/battery', '/care', '/ai', '/garage', '/dashboard', '/anatomy', '/credits'];

/** offline, a car in the garage (so the car-dependent panels render), errors collected */
async function prepare(page: Page, lang = 'en') {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource|net::ERR|tiles could not|WebGL/i.test(m.text())) errors.push(m.text());
  });
  await page.route(/openfreemap|project-osrm|photon|overpass|upload\.wikimedia\.org|images\.unsplash\.com/, (r) => r.abort());
  await page.route('**/data/stations.json', (r) => r.fulfill({ json: STATIONS }));
  await page.addInitScript((l) => {
    sessionStorage.setItem('voltroute:intro', '1');
    localStorage.setItem('voltroute:lang', l);
    if (!localStorage.getItem('voltroute:v1')) localStorage.setItem('voltroute:v1', JSON.stringify({ cars: [{ uid: 'c1', vehicleId: 'tesla-model-y-rwd-2022', odometerKm: 24600, socPct: 54 }], activeCar: 'c1' }));
  }, lang);
  return errors;
}

/** elements that reach past the screen's edges, outside any container that scrolls or clips them */
const overflow = (page: Page, width: number) =>
  page.evaluate((w) => {
    if (document.documentElement.scrollWidth <= w + 1) return [];
    const clipped = (el: Element) => {
      for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(e).overflowX)) return true;
      return false;
    };
    const out = [`scrollWidth ${document.documentElement.scrollWidth} > ${w}`];
    for (const el of document.body.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (r.width && (r.right > w + 1 || r.left < -1) && !clipped(el)) out.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} [${Math.round(r.left)}..${Math.round(r.right)}]`);
      if (out.length > 6) break;
    }
    return out;
  }, width);

/** visible controls under 44 px: buttons, links that are not words inside a sentence, fields, summaries */
const smallTargets = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,summary,[role=button]')) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (!r.width || !r.height || cs.visibility === 'hidden' || el.closest('[aria-hidden="true"],.sr-only,td')) continue;
      if (el.tagName === 'A' && cs.display === 'inline') continue; // a link inside a sentence
      if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
        if ((el.closest('label')?.getBoundingClientRect().height ?? 0) < 43.5) out.push(`${el.type} without a 44 px label`);
        continue;
      }
      if (r.height < 43.5) out.push(`${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    return out;
  });

const brokenImages = (page: Page) =>
  page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && new URL(i.src, location.href).origin === location.origin && i.getBoundingClientRect().width > 0 && i.style.display !== 'none').map((i) => i.src));

const SCREENS: { name: string; width: number; height: number; all: boolean }[] = [
  { name: 'small phone', width: 320, height: 640, all: true },
  { name: 'iPhone SE', width: 375, height: 667, all: false },
  { name: 'iPhone 14', width: 390, height: 844, all: true },
  { name: 'Pixel 7', width: 393, height: 852, all: false },
  { name: 'large phone', width: 430, height: 932, all: false },
  { name: 'phone landscape', width: 844, height: 390, all: true },
  { name: 'tablet portrait', width: 768, height: 1024, all: true },
  { name: 'tablet landscape', width: 1024, height: 768, all: false },
];

for (const s of SCREENS) {
  test.describe(`responsive @ ${s.name} ${s.width}×${s.height}`, () => {
    test.use({ viewport: { width: s.width, height: s.height }, isMobile: s.width < 1024, hasTouch: s.width < 1280 });
    test('no horizontal overflow, script error or broken image on any page', async ({ page }) => {
      const errors = await prepare(page);
      for (const path of s.all ? ROUTES : ['/', '/map', '/route', '/ai', '/dashboard']) {
        await page.goto(path);
        await expect(page.locator('main')).toBeVisible();
        await page.waitForTimeout(250);
        expect(await overflow(page, s.width), `${path} overflows`).toEqual([]);
        expect(await brokenImages(page), `${path} broken images`).toEqual([]);
      }
      expect(errors).toEqual([]);
    });
  });
}

test.describe('responsive @ desktop widths', () => {
  for (const width of [1280, 1440, 1920]) {
    test(`${width} px: no horizontal overflow, the header nav and the dropdown menu`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const errors = await prepare(page);
      for (const path of ['/', '/map', '/route', '/ai', '/dashboard', '/vehicles']) {
        await page.goto(path);
        expect(await overflow(page, width), `${path} overflows`).toEqual([]);
      }
      await expect(page.getByRole('navigation', { name: 'Main (mobile)' })).toBeHidden();
      const more = page.getByTestId('menu-button');
      await expect(more).toHaveAccessibleName('More');
      await more.click();
      const menu = page.getByRole('navigation', { name: 'Main (menu)' });
      await expect(menu.getByRole('link')).toHaveCount(11);
      await expect(page.getByTestId('menu-sheet')).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(menu).toHaveCount(0);
      await expect(more).toBeFocused();
      expect(errors).toEqual([]);
    });
  }
});

test.describe('phone (390 × 844, touch)', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('every control is a 44 px touch target', async ({ page }) => {
    await prepare(page);
    for (const path of ROUTES) {
      await page.goto(path);
      await expect(page.locator('main')).toBeVisible();
      await page.waitForTimeout(250);
      expect(await smallTargets(page), `${path} small targets`).toEqual([]);
    }
  });

  test('menu: every destination, languages, sound and lite mode; focus kept inside, Escape closes, page locked', async ({ page }) => {
    await prepare(page);
    await page.goto('/dashboard');
    const button = page.getByTestId('menu-button');
    await expect(button).toHaveAccessibleName('Menu');
    await button.click();
    const sheet = page.getByRole('dialog', { name: 'Menu' });
    await expect(sheet).toBeVisible();
    // the sheet covers the screen, inside the safe areas
    const box = (await sheet.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(389);
    expect(box.height).toBeGreaterThanOrEqual(843);
    for (const name of ['Home', 'Charging Map', 'Search', 'Route Planner', 'Electric Anatomy', 'Vehicles', 'Volt AI', 'My Garage', 'Dashboard']) await expect(sheet.getByRole('link', { name, exact: true })).toBeVisible();
    await expect(sheet.getByRole('group', { name: 'Language' }).getByRole('button')).toHaveCount(5);
    await expect(sheet.getByRole('switch', { name: /Sound/ })).toHaveAttribute('aria-checked', 'false');
    await expect(page.locator('html')).toHaveClass(/menu-open/);
    // focus moved in, and Tab never leaves the sheet
    await expect(sheet.locator(':focus')).toHaveCount(1);
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    await expect(button).toBeFocused();
    await expect(page.locator('html')).not.toHaveClass(/menu-open/);
    // lite mode from the menu is kept in this browser
    await button.click();
    const lite = sheet.getByRole('switch', { name: 'Lite mode' });
    const before = await lite.getAttribute('aria-checked');
    await lite.click();
    await expect(lite).toHaveAttribute('aria-checked', before === 'true' ? 'false' : 'true');
    expect(await page.evaluate(() => localStorage.getItem('voltroute:lite'))).toBe(before === 'true' ? '0' : '1');
    // a destination closes the sheet; Search opens the map with its field focused
    await sheet.getByRole('link', { name: 'Search', exact: true }).click();
    await expect(page).toHaveURL(/\/map\?focus=search/);
    await expect(sheet).toHaveCount(0);
    await expect(page.getByTestId('map-search')).toBeFocused();
  });

  test('menu in Hebrew: right to left, nothing overflows', async ({ page }) => {
    await prepare(page, 'he');
    await page.goto('/route');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.getByTestId('menu-button').click();
    await expect(page.getByTestId('menu-sheet')).toBeVisible();
    expect(await overflow(page, 390)).toEqual([]);
    await page.getByTestId('menu-sheet').getByRole('button', { name: 'FR' }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.getByTestId('menu-close')).toContainText('Fermer');
  });

  test('bottom bar navigates, and steps aside while the keyboard is up', async ({ page }) => {
    await prepare(page);
    await page.goto('/dashboard');
    const bar = page.getByRole('navigation', { name: 'Main (mobile)' });
    await bar.getByRole('link', { name: 'Volt AI' }).click();
    await expect(page).toHaveURL(/\/ai$/);
    await page.getByTestId('ask-input').focus();
    await expect(page.locator('nav[aria-label="Main (mobile)"]')).toHaveAttribute('inert', '');
    await page.getByTestId('ask-input').fill('How can I improve my range?');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('chat')).toContainText(/range/i);
    // the field stays on screen above the keyboard area, with the answer in view
    await expect(page.getByTestId('ask-input')).toBeInViewport();
    await page.getByTestId('ask-input').blur();
    await expect(page.locator('nav[aria-label="Main (mobile)"]')).not.toHaveAttribute('inert', '');
  });

  test('map: a station opens the map with a sheet; Details leads to the full card; close clears it', async ({ page }) => {
    await prepare(page);
    await page.goto('/map');
    await page.getByTestId('station-row').first().click();
    const sheet = page.getByTestId('map-sheet');
    await expect(sheet).toBeVisible();
    await expect(page.getByTestId('map-view-toggle')).toBeInViewport();
    // the map's own zoom and compass buttons are thumb-sized too (when WebGL draws the map)
    for (const control of await page.locator('.maplibregl-ctrl-group button').all()) expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await sheet.getByRole('button', { name: 'Details' }).click();
    await expect(page.getByTestId('station-card')).toBeInViewport();
    await sheet.getByRole('button', { name: 'Close' }).click();
    await expect(sheet).toHaveCount(0);
  });
});
