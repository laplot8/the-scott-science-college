import { test as base, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const evidence = resolve(
  process.env.SCOTT_ACADEMICS_EVIDENCE ??
    '../../docs/evidence/academics-v4-implementation-2026-10-25/browser',
);
const test = base.extend<{ readOnlyRequests: void }>({
  readOnlyRequests: [
    async ({ context, baseURL }, use) => {
      const mutationAttempts: string[] = [];
      await context.route('**/*', (route) => {
        const request = route.request(),
          url = new URL(request.url());
        const readOnly = ['GET', 'HEAD'].includes(request.method());
        if (!readOnly) mutationAttempts.push(`${request.method()} ${url.pathname}`);
        const approvedAPI =
          !url.pathname.startsWith('/api/') ||
          /^\/api\/(?:media\/|programs(?:\/|$))/.test(url.pathname);
        return readOnly && url.origin === baseURL && approvedAPI ? route.continue() : route.abort();
      });
      await mkdir(evidence, { recursive: true });
      await use();
      expect(
        mutationAttempts,
        'No mutation request may be attempted against retained data',
      ).toEqual([]);
    },
    { auto: true },
  ],
});
async function ready(page: Page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
}
async function save(page: Page, name: string) {
  await page.screenshot({ path: resolve(evidence, name + '.png') });
}
const programNames = [
  'F.Sc. Pre-Medical',
  'F.Sc. Pre-Engineering',
  'ICS',
  'F.A.',
  'F.A. Information Technology',
  'ADP Arts',
  'BS Zoology',
  'BS Botany',
  'BS Chemistry',
  'BS Information Technology',
  'BS Computer Science',
  'BS Software Engineering',
];
async function expectCompleteListing(page: Page, names = programNames) {
  await expect(page.locator('.academic-card h3')).toHaveText(names);
  await expect(page.locator('.academics-hub .pagination')).toHaveCount(0);
  const summary = `Showing all ${names.length} ${names.length === 1 ? 'program' : 'programs'}`;
  await expect(page.locator('.collection-status')).toHaveText(summary);
  await expect(page.locator('#program-results-summary')).toHaveText(summary);
}
for (const width of [320, 360, 390, 768, 1024, 1440]) {
  test(`Academics compact responsive layout at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 500 ? 844 : 1000 });
    await page.goto('/academics');
    await ready(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Academics & programs');
    await expectCompleteListing(page);
    const metrics = await page.evaluate(() => {
      const grid = document.querySelector('.academic-grid')!,
        card = grid.firstElementChild!,
        box = card.getBoundingClientRect();
      return {
        overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
        firstY: box.top + scrollY,
        columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
        description: getComputedStyle(card.querySelector('p:not(.eyebrow)')!).fontSize,
        action: getComputedStyle(card.querySelector('a')!).fontSize,
        h1: getComputedStyle(document.querySelector('h1')!).fontFamily,
        targets: [
          ...document.querySelectorAll(
            '.category-tabs a, .academic-card a, .academics-hero .button, .program-guidance .button',
          ),
        ].map((e) => ({
          height: e.getBoundingClientRect().height,
          width: e.getBoundingClientRect().width,
        })),
      };
    });
    expect(metrics.overflow).toBe(0);
    expect(metrics.columns).toBe(width < 768 ? 1 : width < 1024 ? 2 : 3);
    expect(metrics.description).toBe('16px');
    expect(metrics.action).toBe('14px');
    expect(metrics.h1).toContain('sourceSerif');
    for (const target of metrics.targets) {
      expect(target.height).toBeGreaterThanOrEqual(44);
      expect(target.width).toBeGreaterThanOrEqual(44);
    }
    if (width === 390) expect(metrics.firstY).toBeLessThanOrEqual(900);
    if (width === 1440) expect(metrics.firstY).toBeLessThanOrEqual(780);
    await save(page, `academics-${width}-first`);
    await page.screenshot({
      path: resolve(evidence, `academics-${width}-full.png`),
      fullPage: true,
    });
    await test.info().attach('layout', {
      body: JSON.stringify(metrics, null, 2),
      contentType: 'application/json',
    });
  });
}
for (const width of [390, 1440]) {
  for (const [name, query, count, summary] of [
    ['default', '', 12, 'Showing all 12 programs'],
    ['filtered', '?category=undergraduate', 6, 'Showing all 6 programs'],
    ['no-match', '?q=zz-unmatched-academics-v4', 0, '0 programs match your search'],
    ['invalid', '?category=invalid', 0, 'These program filters are not valid.'],
  ] as const) {
    test(`Academics ${name} state and accessibility at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
      await page.goto('/academics' + query);
      await ready(page);
      await expect(page.locator('.academic-card')).toHaveCount(count);
      await expect(page.locator('.collection-status')).toHaveText(summary);
      await expect(page.locator('#program-results-summary')).toHaveText(summary);
      await expect(page.locator('.academics-hub .pagination')).toHaveCount(0);
      if (name === 'invalid') {
        await expect(page.getByRole('main').getByRole('alert')).toContainText(
          'Reset program filters',
        );
        await expect(page.locator('main')).not.toContainText('12 programs');
      }
      if (name === 'no-match')
        await expect(page.getByRole('link', { name: 'View all programs' })).toHaveAttribute(
          'href',
          '/academics',
        );
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const axeResult = await page.evaluate(async () => {
        const axe = (
          window as unknown as {
            axe: {
              run: (
                root: Document,
                options: object,
              ) => Promise<{ violations: unknown[]; incomplete: unknown[] }>;
            };
          }
        ).axe;
        return axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
        });
      });
      expect(axeResult.violations).toEqual([]);
      await test.info().attach('axe', {
        body: JSON.stringify(axeResult, null, 2),
        contentType: 'application/json',
      });
      await page.screenshot({
        path: resolve(evidence, `${name}-${width}-full.png`),
        fullPage: true,
      });
    });
  }
  test(`Academics all names and category filters expose every eligible record at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await page.goto('/academics');
    await ready(page);
    await expectCompleteListing(page);
    for (const [label, names] of [
      ['Intermediate', programNames.slice(0, 5)],
      ['Associate degree', programNames.slice(5, 6)],
      ['Undergraduate', programNames.slice(6)],
    ] as const) {
      const link = page.locator('.category-tabs').getByRole('link', { name: label, exact: true });
      await link.click();
      await expectCompleteListing(page, [...names]);
      await expect(link).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('#program-list-title')).not.toBeFocused();
    }
    await page.getByRole('searchbox').fill('Software');
    await expectCompleteListing(page, ['BS Software Engineering']);
    await expect(page.getByRole('searchbox')).toBeFocused();
    await save(page, `last-program-search-${width}`);
  });
  test(`Academics search filters clear and history preserve focus at ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await page.goto('/academics');
    await ready(page);
    const input = page.getByRole('searchbox', { name: 'Search programs' });
    await input.fill('Chemistry');
    await expect(page.locator('.academic-card')).toHaveCount(3);
    await expect(input).toBeFocused();
    await page
      .locator('.category-tabs')
      .getByRole('link', { name: 'Undergraduate', exact: true })
      .click();
    await expect(page.locator('.academic-card h3')).toHaveText(['BS Chemistry']);
    await expect(page.locator('#program-list-title')).not.toBeFocused();
    await page.goBack();
    await expect(page.locator('.academic-card')).toHaveCount(3);
    await expect(input).toHaveValue('Chemistry');
    await expect(page.locator('#program-list-title')).not.toBeFocused();
    await page.goForward();
    await expect(page.locator('.academic-card')).toHaveCount(1);
    await expect(page.locator('#program-list-title')).not.toBeFocused();
    await page.getByRole('link', { name: 'Clear filters' }).click();
    await expect(input).toHaveValue('');
    await expectCompleteListing(page);
    await expect(page.locator('#program-list-title')).not.toBeFocused();
  });
  test(`Academics enquiry preserves program preselection at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    await page.goto('/academics');
    await ready(page);
    await page.locator('.academic-card a').first().click();
    await expect(page).toHaveURL(/\/contact\?program=f-sc-pre-medical#inquiry$/);
    await ready(page);
    await expect(page.locator('select[name=category]')).toHaveValue('admissions');
    await expect(page.locator('input[name=subject]')).toHaveValue(
      'Admissions inquiry: F.Sc. Pre-Medical',
    );
    await save(page, `program-contact-${width}`);
  });
}
test('Academics newer search supersedes a delayed earlier search without stealing focus', async ({
  page,
}) => {
  let release!: () => void, requested!: () => void;
  const gate = new Promise<void>((done) => {
    release = done;
  });
  const started = new Promise<void>((done) => {
    requested = done;
  });
  await page.route('**/academics?**', async (route) => {
    if (new URL(route.request().url()).searchParams.get('q') === 'Software') {
      requested();
      await gate;
    }
    await route.continue();
  });
  await page.goto('/academics');
  await ready(page);
  const input = page.getByRole('searchbox');
  await input.fill('Software');
  await started;
  await input.fill('Chemistry');
  await expect(page.locator('.academic-card')).toHaveCount(3);
  release();
  await ready(page);
  await expect(input).toBeFocused();
  await expect(page.locator('#program-list-title')).not.toBeFocused();
  await expect(page).toHaveURL(/q=Chemistry/);
  await expect(page.locator('.academics-hub .pagination')).toHaveCount(0);
});
test('Academics legacy page URLs show the same complete listing and modified category links stay native', async ({
  page,
}) => {
  for (const query of ['?page=2', '?page=1000&limit=1']) {
    await page.goto('/academics' + query);
    await ready(page);
    await expectCompleteListing(page);
    await expect(page.locator('#program-list-title')).not.toBeFocused();
    const hrefs = await page
      .locator('.category-tabs a')
      .evaluateAll((links) => links.map((a) => a.getAttribute('href')!));
    for (const href of hrefs) {
      const url = new URL(href, 'http://localhost');
      expect(url.searchParams.has('page')).toBe(false);
      expect(url.searchParams.has('limit')).toBe(false);
    }
  }
  await page.goto('/academics?q=Software&page=2&limit=1');
  await ready(page);
  await expectCompleteListing(page, ['BS Software Engineering']);
  await page.goto('/academics?page=2');
  await ready(page);
  await page
    .locator('.category-tabs')
    .getByRole('link', { name: 'Undergraduate', exact: true })
    .click({ modifiers: ['ControlOrMeta'] });
  await expect(page).toHaveURL(/page=2/);
  await expect(page.locator('#program-list-title')).not.toBeFocused();
});
test('Academics native GET and SSR cards work without JavaScript', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  await context.route('**/*', (route) => {
    const r = route.request(),
      u = new URL(r.url());
    return ['GET', 'HEAD'].includes(r.method()) &&
      u.origin === baseURL &&
      (!u.pathname.startsWith('/api/') || u.pathname.startsWith('/api/media/'))
      ? route.continue()
      : route.abort();
  });
  try {
    const page = await context.newPage();
    await page.goto('/academics');
    await expectCompleteListing(page);
    await page.goto('/academics?page=2&limit=1');
    await expectCompleteListing(page);
    expect(
      await page
        .locator('.academic-card')
        .first()
        .evaluate((e) => getComputedStyle(e).opacity),
    ).toBe('1');
    await page.getByRole('searchbox').fill('Chemistry');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(page.locator('.academic-card')).toHaveCount(3);
    await expect(page).toHaveURL(/q=Chemistry/);
    await save(page, 'native-get-390');
  } finally {
    await context.close();
  }
});
test('Academics preserves legacy redirect and unknown/private program 404 boundaries', async ({
  request,
}) => {
  const known = await request.get('/academics/f-sc-pre-medical', { maxRedirects: 0 });
  expect(known.status()).toBe(308);
  expect(known.headers().location).toBe('/academics?q=F.Sc.%20Pre-Medical#f-sc-pre-medical');
  const unknown = await request.get('/academics/zz-academics-audit-unknown', { maxRedirects: 0 });
  expect(unknown.status()).toBe(404);
  for (const slug of ['i-com', 'bs-mathematics', 'bs-english']) {
    const privateProgram = await request.get(`/academics/${slug}`, { maxRedirects: 0 });
    expect(privateProgram.status()).toBe(404);
  }
  const response = await request.get('/api/programs?limit=24'),
    data = (await response.json()).data;
  expect(data.total).toBe(12);
  expect(
    data.items.filter((item: { category: string }) => item.category === 'intermediate'),
  ).toHaveLength(5);
  expect(
    data.items.filter((item: { category: string }) => item.category === 'associate'),
  ).toHaveLength(1);
  expect(
    data.items.filter((item: { category: string }) => item.category === 'undergraduate'),
  ).toHaveLength(6);
});
test('Academics card and category keyboard focus retain reduced-motion behavior', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/academics');
  await ready(page);
  await page.getByRole('searchbox').focus();
  await page.keyboard.press('Tab');
  const all = page.locator('.category-tabs a').first();
  await expect(all).toBeFocused();
  expect(await all.evaluate((e) => e.matches(':focus-visible'))).toBe(true);
  const card = page.locator('.academic-card').first(),
    link = card.locator('a');
  await link.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  expect(await link.evaluate((e) => e.matches(':focus-visible'))).toBe(true);
  await link.hover();
  expect(await card.evaluate((e) => getComputedStyle(e).transform)).toBe('none');
  expect(await card.evaluate((e) => getComputedStyle(e).borderRadius)).toBe('18px');
  await card.screenshot({ path: resolve(evidence, 'card-keyboard-focus.png') });
});
test('Academics hover and navigation work across the single program link surface', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/academics');
  await ready(page);
  const card = page.locator('.academic-card').first();
  const link = card.getByRole('link');
  await expect(link).toHaveCount(1);
  await expect(link).toHaveAttribute('href', '/contact?program=f-sc-pre-medical#inquiry');
  await card.scrollIntoViewIfNeeded();
  const box = await card.boundingBox();
  expect(box).not.toBeNull();
  const point = { x: box!.x + box!.width - 10, y: box!.y + 10 };
  await page.mouse.move(point.x, point.y);
  await expect
    .poll(() => card.evaluate((e) => getComputedStyle(e).transform))
    .toBe('matrix(1, 0, 0, 1, 0, -3)');
  await card.screenshot({ path: resolve(evidence, 'card-hover.png') });
  await page.mouse.click(point.x, point.y);
  await expect(page).toHaveURL(/\/contact\?program=f-sc-pre-medical#inquiry$/);
});
test('Academics enlarged text and 400-percent-equivalent narrow reflow do not clip', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/academics?limit=24');
  await ready(page);
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  expect(
    await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth)),
  ).toBe(0);
  const clipped = await page
    .locator('.academic-card h3, .academic-card p:not(.eyebrow)')
    .evaluateAll((es) =>
      es.filter((e) => e.scrollWidth > e.clientWidth + 2).map((e) => e.textContent),
    );
  expect(clipped).toEqual([]);
  await save(page, 'enlarged-text-390');
  await page.setViewportSize({ width: 360, height: 844 });
  await page.goto('/academics');
  await ready(page);
  expect(
    await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth)),
  ).toBe(0);
});
