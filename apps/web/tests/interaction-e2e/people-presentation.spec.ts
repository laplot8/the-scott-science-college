import { test, expect, type Page } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const phase = process.env.SCOTT_PEOPLE_PHASE ?? 'after';
const after = phase === 'after';
// In explicit local-presentation runs, private-state cases use the unsigned production backend.
const ordinaryOrigin =
  process.env.SCOTT_LOCAL_PEOPLE_E2E === '1' ? 'http://127.0.0.1:4602' : 'http://127.0.0.1:4600';
const evidence = resolve('../../docs/evidence/people-presentation-2026-10-20', phase);
const catalogue = JSON.parse(await readFile('../../content/migration/catalogue.json', 'utf8'));
const names: string[] = catalogue.people.map((p: { title: string }) => p.title);

async function guard(page: Page) {
  await page.route('**/*', (route) => {
    const r = route.request();
    const u = new URL(r.url());
    if (!['GET', 'HEAD'].includes(r.method()) || u.pathname.includes('/tracking'))
      throw Error('Read-only people regression refused a mutation or tracking request.');
    return u.origin === 'http://127.0.0.1:4600' ||
      u.origin === ordinaryOrigin ||
      u.protocol === 'data:'
      ? route.continue()
      : route.abort();
  });
}
async function settle(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForTimeout(400);
}
async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}
async function axe(page: Page, name: string) {
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const result = await page.evaluate(() =>
    window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
    }),
  );
  await writeFile(resolve(evidence, `axe-${name}.json`), JSON.stringify(result, null, 2));
  expect(result.violations.map((v) => v.id)).toEqual([]);
}
async function mockPage(page: Page) {
  // A standalone about:blank document, never a route or response of the college application.
  const response = await page.request.get(`${ordinaryOrigin}/about`);
  const html = await response.text();
  const sheets = [...html.matchAll(/<link[^>]+href="([^"]+\.css(?:\?[^"]*)?)"[^>]*>/g)].map(
    (m) => m[1],
  );
  expect(sheets.length).toBeGreaterThan(0);
  // Reuse the root font-variable classes in this isolated, clearly labelled component fixture.
  const bodyClass = (html.match(/<body[^>]*class="([^"]*)"/)?.[1] ?? '')
    .split(/\s+/)
    .filter((name) => /^[a-zA-Z0-9_-]+$/.test(name))
    .join(' ');
  const fixture = await readFile(resolve(evidence, '../harness.html'), 'utf8');
  await page.setContent(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Isolated people component test</title><base href="${ordinaryOrigin}/">${sheets.map((s) => `<link rel="stylesheet" href="${s}">`).join('')}</head><body class="${bodyClass}">${fixture}</body></html>`,
  );
  await settle(page);
  // Load existing approved portraits through their real approved media URLs only.
  await page.locator('img').evaluateAll(async (images) => {
    const photos = images.filter((i): i is HTMLImageElement => i instanceof HTMLImageElement);
    photos.forEach((i) => {
      i.loading = 'eager';
    });
    await Promise.all(photos.map((i) => i.decode()));
  });
}
test.beforeEach(async ({ page }) => {
  await mkdir(evidence, { recursive: true });
  await guard(page);
});

for (const width of [360, 390, 768, 1024, 1440]) {
  test(`real About/Faculty remain private with working CTAs at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 960 });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    for (const [slug, path, selector, href] of [
      ['about', '/about', '.about-hero .button', '/academics'],
      ['faculty', '/faculty', '.directory-closing .button', '/contact?category=general#inquiry'],
    ]) {
      const response = await page.goto(`${ordinaryOrigin}${path}`);
      expect(response?.status()).toBe(200);
      await settle(page);
      const html = await response!.text();
      for (const name of names) expect(html).not.toContain(name);
      await expect(page.locator('main .leadership-profile')).toHaveCount(0);
      await expect(page.locator('main h1')).toHaveCount(1);
      await noOverflow(page);
      const cta = page.locator(selector);
      await expect(cta).toHaveAttribute('href', href);
      expect(await cta.evaluate((el) => getComputedStyle(el).borderRadius)).toBe(
        after ? '16px' : '5px',
      );
      await page.screenshot({
        path: resolve(evidence, `${slug}-${width}-viewport.png`),
        animations: 'disabled',
      });
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) {
          scrollTo(0, y);
          await new Promise((d) => setTimeout(d, 30));
        }
        scrollTo(0, 0);
      });
      await settle(page);
      await page.screenshot({
        path: resolve(evidence, `${slug}-${width}-full.png`),
        fullPage: true,
        animations: 'disabled',
      });
      if ([390, 1440].includes(width)) await axe(page, `${slug}-${width}`);
    }
    expect(errors).toEqual([]);
  });

  test(`ISOLATED MOCK ONLY: shared portrait variants at ${width}px`, async ({ page }) => {
    test.skip(!after, 'New component presentation is measured only after implementation.');
    await page.setViewportSize({ width, height: 960 });
    await mockPage(page);
    const observations = [];
    for (const selector of [
      '.people-grid--director',
      '.people-grid--administration',
      '.people-grid--coordinator',
      '.people-grid--directory',
    ]) {
      const grid = page.locator(selector);
      const columns = await grid.evaluate(
        (el) => getComputedStyle(el).gridTemplateColumns.split(' ').length,
      );
      expect(columns).toBe(
        selector.includes('administration')
          ? 1
          : selector.includes('coordinator')
            ? width < 640
              ? 1
              : 2
            : width < 640
              ? 1
              : width < 1024
                ? 2
                : 3,
      );
      observations.push({ selector, columns });
      if ([390, 1440].includes(width))
        await grid.locator('..').screenshot({
          path: resolve(evidence, `ISOLATED-MOCK-${selector.split('--')[1]}-${width}.png`),
          animations: 'disabled',
        });
    }
    for (const article of await page.locator('.people-profile').all()) {
      expect(await article.getAttribute('tabindex')).toBeNull();
      expect(await article.getAttribute('role')).toBeNull();
      await expect(article.locator('a')).toHaveCount(0);
      expect(await article.evaluate((el) => getComputedStyle(el).borderRadius)).toBe('16px');
      const media = article.locator('.card-media');
      const b = (await media.boundingBox())!;
      expect(b.width / b.height).toBeCloseTo(4 / 5, 2);
      const image = article.locator('.image-wrapper img');
      if (await image.count()) await expect(image).toHaveCSS('object-fit', 'contain');
    }
    await noOverflow(page);
    await page.screenshot({
      path: resolve(evidence, `ISOLATED-MOCK-people-${width}.png`),
      fullPage: true,
      animations: 'disabled',
    });
    await writeFile(
      resolve(evidence, `mock-geometry-${width}.json`),
      JSON.stringify(observations, null, 2),
    );
    if ([390, 1440].includes(width)) await axe(page, `ISOLATED-MOCK-${width}`);
  });
}

test('public faculty API, navigation, focus and native no-JavaScript destinations persist', async ({
  page,
  browser,
}) => {
  const response = await page.request.get('/api/faculty?limit=24');
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.data.total).toBe(0);
  for (const name of names) expect(JSON.stringify(body)).not.toContain(name);
  for (const [path, selector, target] of [
    ['/about', '.about-hero .button', '/academics'],
    ['/faculty', '.directory-closing .button', '/contact?category=general#inquiry'],
  ]) {
    await page.goto(path);
    const cta = page.locator(selector);
    await cta.focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(cta).toBeFocused();
    expect(await cta.evaluate((el) => getComputedStyle(el).outlineWidth)).toBe('3px');
    await page.screenshot({
      path: resolve(evidence, `${path.slice(1)}-keyboard-focus.png`),
      animations: 'disabled',
    });
    await cta.click();
    await expect(page).toHaveURL(target);
  }
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 960 },
  });
  try {
    const nojs = await context.newPage();
    await guard(nojs);
    await nojs.goto('http://127.0.0.1:4600/about');
    await nojs.locator('.about-hero .button').click();
    await expect(nojs).toHaveURL('http://127.0.0.1:4600/academics');
  } finally {
    await context.close();
  }
});

for (const scale of [2, 4]) {
  test(`live pages and ISOLATED MOCK reflow at ${scale * 100}% equivalent CSS viewport`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280 / scale, height: 960 / scale });
    for (const path of ['/about', '/faculty']) {
      await page.goto(`${ordinaryOrigin}${path}`);
      await settle(page);
      await noOverflow(page);
    }
    if (after) {
      await mockPage(page);
      await noOverflow(page);
      await page.screenshot({
        path: resolve(evidence, `ISOLATED-MOCK-reflow-${scale * 100}.png`),
        fullPage: true,
        animations: 'disabled',
      });
    }
  });
}

test('ISOLATED MOCK long text, 200% text enlargement, static cards and reduced motion', async ({
  page,
}) => {
  test.skip(!after, 'New component fixture is available after implementation.');
  await page.setViewportSize({ width: 390, height: 960 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mockPage(page);
  await page.addStyleTag({ content: 'html {font-size:200% !important}' });
  await noOverflow(page);
  const card = page.locator('.people-profile').first();
  const initial = await card.evaluate((el) => ({
    shadow: getComputedStyle(el).boxShadow,
    transform: getComputedStyle(el).transform,
  }));
  await card.hover();
  expect(await card.evaluate((el) => getComputedStyle(el).boxShadow)).toBe(initial.shadow);
  expect(await card.evaluate((el) => getComputedStyle(el).transform)).toBe('none');
  for (const article of await page.locator('.people-profile').all()) {
    expect(await article.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(await article.evaluate((el) => getComputedStyle(el).cursor)).not.toBe('pointer');
    for (const text of await article.locator('h3, h4, p').all())
      expect(
        await text.evaluate(
          (el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight,
        ),
      ).toBe(true);
  }
  await page.screenshot({
    path: resolve(evidence, 'ISOLATED-MOCK-text-200-reduced-motion.png'),
    fullPage: true,
    animations: 'disabled',
  });
});
