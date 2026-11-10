import { test, expect, type Page } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const evidence = resolve(
  process.env.SCOTT_GALLERY_EVIDENCE ?? '../../docs/evidence/gallery-presentation-2026-10-20/after',
);
const approved = JSON.parse(await readFile('../../content/source-manifest.json', 'utf8')) as {
  assets: { id: string; sha256: string }[];
};
// Existing approved local demonstration order; no database or approval mutation.
const photoOrder = [
  'legacy-33',
  'legacy-40',
  'legacy-41',
  'legacy-42',
  'legacy-44',
  'legacy-45',
  'legacy-46',
  'legacy-10',
  'legacy-11',
  'legacy-13',
  'legacy-14',
  'legacy-15',
  'legacy-37',
  'legacy-31',
  'legacy-32',
  'legacy-12',
  'legacy-43',
];
const requests: { method: string; path: string }[] = [];
test.beforeEach(async ({ page }) => {
  await mkdir(evidence, { recursive: true });
  await page.route('**/*', (route) => {
    const request = route.request(),
      url = new URL(request.url());
    if (!['GET', 'HEAD'].includes(request.method()) || url.pathname.includes('/tracking'))
      throw Error('Gallery regression refused a mutation or tracking request.');
    if (url.origin !== 'http://127.0.0.1:4600' && url.protocol !== 'data:') return route.abort();
    requests.push({ method: request.method(), path: url.pathname });
    return route.continue();
  });
});
test.afterAll(async () => {
  await writeFile(
    resolve(evidence, 'gallery-test-requests.json'),
    JSON.stringify(requests, null, 2),
  );
});
async function settle(page: Page) {
  await page.locator('h1').waitFor();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForTimeout(400);
}
async function shot(page: Page, name: string, fullPage = false) {
  await page.screenshot({
    path: resolve(evidence, `${name}.png`),
    fullPage,
    animations: 'disabled',
  });
}
async function overflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}
async function axe(page: Page, name: string) {
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const result = await page.evaluate(() =>
    window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
    }),
  );
  await writeFile(resolve(evidence, `gallery-axe-${name}.json`), JSON.stringify(result, null, 2));
  expect(result.violations.map((v) => v.id)).toEqual([]);
}
async function currentVisible(page: Page) {
  await expect
    .poll(() =>
      page.locator('.lightbox-thumbnails').evaluate((nav) => {
        const current = nav.querySelector('[aria-current="true"]')!,
          r = current.getBoundingClientRect(),
          n = nav.getBoundingClientRect();
        return r.left >= n.left - 1 && r.right <= n.right + 1;
      }),
    )
    .toBe(true);
}
for (const width of [360, 390, 768, 1024, 1440]) {
  test(`Gallery presentation, disclosure and lightbox at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 960 });
    await page.goto('/gallery');
    await settle(page);
    const grid = page.locator('.gallery-grid');
    await expect(grid.locator(':scope > li')).toHaveCount(12);
    expect(
      await grid.evaluate((g) => getComputedStyle(g).gridTemplateColumns.split(' ').length),
    ).toBe(width < 768 ? 1 : width < 1024 ? 2 : 3);
    await overflow(page);
    const details = page.locator('.gallery-albums');
    await expect(details).not.toHaveAttribute('open', '');
    await expect(details.locator('summary')).toHaveText('Browse 4 albums');
    await details.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(details.locator('a')).toHaveCount(4);
    expect(
      await details
        .locator('ul')
        .evaluate((g) => getComputedStyle(g).gridTemplateColumns.split(' ').length),
    ).toBe(width < 640 ? 1 : width < 1024 ? 2 : 4);
    const hrefs = await details
      .locator('a')
      .evaluateAll((links) => links.map((l) => l.getAttribute('href')));
    expect(hrefs).toEqual([
      '/gallery/scott-college-life',
      '/gallery/scott-farewell',
      '/gallery/scott-learning',
      '/gallery/scott-welcome',
    ]);
    await shot(page, `gallery-${width}-albums-expanded`);
    await details.locator('summary').focus();
    await page.keyboard.press('Enter');
    const opener = page.getByRole('button', {
      name: 'Open photograph 1 of 12 on this page: College life',
      exact: true,
    });
    await opener.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    const buttons = page.locator('.lightbox-toolbar button,.lightbox-controls button');
    for (const button of await buttons.all()) {
      const box = await button.boundingBox();
      // DOM rectangles may differ by a few millionths during dialog positioning.
      expect(Math.round(box!.width * 1000) / 1000).toBeGreaterThanOrEqual(44);
      expect(Math.round(box!.height * 1000) / 1000).toBeGreaterThanOrEqual(44);
    }
    await page.getByRole('button', { name: 'Previous photograph', exact: true }).click();
    await expect(page.locator('.lightbox-controls')).toContainText('12 of 12 on this page');
    await currentVisible(page);
    await shot(page, `gallery-${width}-active-last-visible`);
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
    await page.waitForFunction(
      () => getComputedStyle(document.querySelector('.gallery-lightbox')!).display === 'none',
    );
    if (width === 390 || width === 1440) await axe(page, `settled-${width}`);
  });
}
test('all 17 approved images retain source order, captions, alt text and complete 4:3 framing', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 960 });
  const response = await page.request.get('/api/gallery?limit=24');
  const hub = (await response.json()).data;
  expect(hub.items).toHaveLength(17);
  await page.goto('/gallery?limit=24');
  await settle(page);
  const cards = page.locator('.gallery-grid > li');
  await expect(cards).toHaveCount(17);
  for (const [index, item] of hub.items.entries()) {
    const legacyId = photoOrder[index];
    const raw = await page.request.get(item.image.src);
    expect(raw.status()).toBe(200);
    expect(
      createHash('sha256')
        .update(await raw.body())
        .digest('hex'),
    ).toBe(approved.assets.find((a) => a.id === legacyId)!.sha256);
    const card = cards.nth(index);
    await card.scrollIntoViewIfNeeded();
    const img = card.locator('.gallery-photo img');
    await expect
      .poll(() =>
        img.evaluate(
          (i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0,
        ),
      )
      .toBe(true);
    const frame = await card.locator('.gallery-photo').boundingBox();
    expect(frame!.width / frame!.height).toBeCloseTo(4 / 3, 2);
    await expect(img).toHaveCSS('object-fit', 'contain');
    await expect(img).toHaveCSS('transform', 'none');
    await expect(img).toHaveAttribute('alt', item.image.alt);
    await expect(card.locator('figcaption')).toContainText(item.caption);
    await expect(card.locator('time')).toHaveCount(0);
    await card
      .locator('.gallery-photo')
      .screenshot({ path: resolve(evidence, `photo-${legacyId}-390.png`), animations: 'disabled' });
    if (['legacy-40', 'legacy-46', 'legacy-43', 'legacy-12'].includes(legacyId))
      await card.screenshot({
        path: resolve(evidence, `critical-${legacyId}-390.png`),
        animations: 'disabled',
      });
  }
  await overflow(page);
});
test('390px regression: every active thumbnail is visible without moving dialog/page scroll or focus', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 960 });
  await page.goto('/gallery');
  await settle(page);
  await page.locator('.gallery-open-visual').first().click();
  const next = page.getByRole('button', { name: 'Next photograph', exact: true });
  await next.focus();
  const initial = await page.evaluate(() => ({
    page: scrollY,
    dialog: document.querySelector('dialog')!.scrollTop,
  }));
  for (let index = 0; index < 12; index++) {
    await currentVisible(page);
    await expect(next).toBeFocused();
    expect(
      await page.evaluate(() => ({
        page: scrollY,
        dialog: document.querySelector('dialog')!.scrollTop,
      })),
    ).toEqual(initial);
    await page.keyboard.press('ArrowRight');
  }
  await page.getByRole('button', { name: 'Previous photograph', exact: true }).click();
  await currentVisible(page);
  const stage = page.locator('.lightbox-stage');
  await stage.dispatchEvent('pointerdown', { pointerType: 'touch', clientX: 300, clientY: 100 });
  await stage.dispatchEvent('pointerup', { pointerType: 'touch', clientX: 100, clientY: 100 });
  await currentVisible(page);
  await page.getByRole('button', { name: /^View photograph 7:/ }).click();
  await currentVisible(page);
  await shot(page, 'gallery-390-middle-thumbnail-visible');
  await axe(page, 'lightbox-390');
});
test('short-height and landscape dialogs remain scrollable with reachable controls', async ({
  page,
}) => {
  for (const [width, height] of [
    [390, 640],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto('/gallery');
    await settle(page);
    await page.locator('.gallery-open-visual').first().click();
    const dialog = page.getByRole('dialog');
    expect(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
    await page.getByRole('button', { name: 'Next photograph', exact: true }).click();
    await currentVisible(page);
    await shot(page, `gallery-${width}x${height}-dialog`);
    await page.getByRole('button', { name: 'Close lightbox' }).click();
    await expect(dialog).not.toBeVisible();
  }
});
test('reduced motion and enlarged-text reflow preserve composition and controls', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [720, 360]) {
    await page.setViewportSize({ width, height: 960 });
    await page.goto('/gallery');
    await settle(page);
    await page.addStyleTag({ content: 'html { font-size: 200%; }' });
    await page.locator('.gallery-open-visual').first().hover();
    await expect(page.locator('.gallery-grid img').first()).toHaveCSS('transform', 'none');
    await expect(page.locator('.gallery-grid img').first()).toHaveCSS('transition-duration', '0s');
    await overflow(page);
    await shot(page, `gallery-enlarged-${width}`, true);
    await page.locator('.gallery-open-visual').first().click();
    expect(await page.getByRole('dialog').evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(
      true,
    );
    await page.keyboard.press('Escape');
  }
});
test('single-photo album keeps disabled navigation and accessible album back-link', async ({
  page,
}) => {
  await page.goto('/gallery/scott-learning');
  await settle(page);
  await expect(page.getByRole('link', { name: '← All photographs & albums' })).toHaveAttribute(
    'href',
    '/gallery',
  );
  await page.locator('.gallery-open-visual').click();
  await expect(
    page.getByRole('button', { name: 'Previous photograph', exact: true }),
  ).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Next photograph', exact: true })).toBeDisabled();
  await expect(page.locator('.lightbox-thumbnails')).toHaveCount(0);
  await axe(page, 'single-lightbox');
});

test('category/search/album/reset/history and all four album destinations remain read-only', async ({
  page,
}) => {
  await page.goto('/gallery');
  await settle(page);
  await page
    .getByRole('navigation', { name: 'Gallery categories' })
    .getByRole('link', { name: 'Academic activities' })
    .click();
  await expect(page).toHaveURL(/category=academics/);
  await expect(page.locator('.gallery-grid > li')).toHaveCount(1);
  await page.goBack();
  await expect(page.locator('.gallery-grid > li')).toHaveCount(12);
  await page.getByLabel('Choose an album').selectOption('scott-farewell');
  await expect(page.locator('.gallery-grid > li')).toHaveCount(2);
  await page.getByRole('link', { name: 'Clear filters', exact: true }).click();
  await expect(page.locator('.gallery-grid > li')).toHaveCount(12);
  await page.getByLabel('Search albums and photographs').fill('read-only-gallery-no-match');
  await expect(
    page.getByRole('heading', { name: 'No photographs match these filters.' }),
  ).toBeVisible();
  await axe(page, 'empty');
  await page.getByRole('link', { name: 'View all photographs', exact: true }).click();
  await expect(page.getByLabel('Search albums and photographs')).toHaveValue('');
  for (const [slug, count] of [
    ['scott-college-life', 12],
    ['scott-farewell', 2],
    ['scott-learning', 1],
    ['scott-welcome', 1],
  ] as const) {
    await page.goto(`/gallery/${slug}`);
    await settle(page);
    await expect(page.locator('.gallery-grid > li')).toHaveCount(count);
    await overflow(page);
  }
});
test.describe('touch input', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test('tap and swipe preserve visible active thumbnail and return focus', async ({ page }) => {
    await page.goto('/gallery');
    await settle(page);
    const opener = page.locator('.gallery-open-visual').first();
    await opener.tap();
    await page.getByRole('button', { name: 'Previous photograph', exact: true }).tap();
    await currentVisible(page);
    const stage = page.locator('.lightbox-stage');
    await stage.dispatchEvent('pointerdown', { pointerType: 'touch', clientX: 300, clientY: 100 });
    await stage.dispatchEvent('pointerup', { pointerType: 'touch', clientX: 100, clientY: 100 });
    await currentVisible(page);
    await shot(page, 'gallery-390-touch-visible');
    await page.getByRole('button', { name: 'Close lightbox' }).tap();
    await expect(opener).toBeFocused();
    await overflow(page);
  });
});
test.describe('native no-JavaScript fallback', () => {
  test.use({ javaScriptEnabled: false });
  test('retains GET form semantics, real category links and native album disclosure', async ({
    page,
  }) => {
    await page.goto('/gallery');
    const form = page.getByRole('form', { name: 'Filter gallery albums' });
    await expect(form).toHaveAttribute('method', 'get');
    await expect(form).toHaveAttribute('action', '/gallery');
    await expect(form.getByRole('button', { name: 'View album' })).toBeEnabled();
    await page.locator('.gallery-albums summary').click();
    await expect(page.locator('.gallery-albums')).toHaveAttribute('open', '');
    await page
      .getByRole('navigation', { name: 'Gallery categories' })
      .getByRole('link', { name: 'Academic activities' })
      .click();
    await expect(page.locator('.gallery-grid > li')).toHaveCount(1);
    // Deliberately do not submit even a native GET form against the retained demo.
  });
});
