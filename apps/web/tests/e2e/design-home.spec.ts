import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import type * as axe from 'axe-core';
declare global {
  interface Window {
    axe: typeof axe;
    scottVitals: { name: string; value: number }[];
  }
}
const require = createRequire(import.meta.url);
const output = resolve(process.env.SCOTT_SHARED_EVIDENCE_DIR ?? '../../docs/evidence/phase-03-04');
const homeReviewOrigin = process.env.SCOTT_HOME_REVIEW_ORIGIN ?? 'http://127.0.0.1:4600';
if (!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(homeReviewOrigin)) {
  throw new Error('Home visual review requires an HTTP loopback origin.');
}
const signedHomeFixture = homeReviewOrigin === 'http://127.0.0.1:4600';
const homeFixtureNotice = signedHomeFixture
  ? 'Local college website presentation'
  : 'Synthetic QA notice';
test.beforeAll(async () => {
  await mkdir(output, { recursive: true });
});
test('public destinations resolve, share the shell, and fit desktop/mobile widths', async ({
  page,
  request,
}) => {
  test.setTimeout(120000);
  for (const width of [320, 360, 390, 768, 1024, 1280, 1440, 1536]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: `${output}/home-${width}.png`, fullPage: true });
  }
  for (const path of [
    '/about',
    '/academics',
    '/admissions',
    '/news',
    '/gallery',
    '/faculty',
    '/faq',
    '/contact',
    '/report-a-problem',
    '/studio',
  ]) {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.locator('.site-header')).toHaveCount(1);
      if (path !== '/studio') {
        await expect(page.locator('.site-footer')).toHaveCount(1);
      } else {
        await expect(page.locator('.site-footer')).toHaveCount(0);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({ path: `${output}/${path.slice(1)}-${width}.png`, fullPage: true });
    }
  }
  await page.goto('/');
  const hrefs = await page
    .locator('a[href^="/"]')
    .evaluateAll((nodes) => [...new Set(nodes.map((n) => n.getAttribute('href')!))]);
  for (const href of hrefs) {
    const res = await request.get(href, { maxRedirects: 0 });
    expect([200, 301, 302, 307, 308], href).toContain(res.status());
  }
});
test('Home calls to action navigate and server HTML contains real main content', async ({
  page,
  request,
}) => {
  await page.goto('/');
  await expect(page.locator('.site-header')).toHaveAttribute('data-enhanced');
  await page.getByRole('link', { name: 'Explore Programs', exact: true }).click();
  await expect(page).toHaveURL(/\/academics$/);
  await page.goto('/');
  await expect(page.locator('.site-header')).toHaveAttribute('data-enhanced');
  await page.locator('.hero').getByRole('link', { name: 'Admissions', exact: true }).click();
  await expect(page).toHaveURL(/\/admissions$/);
  await expect(page.locator('#intake-title')).toHaveText(
    'Contact admissions to confirm current intake',
  );
  await expect(
    page.getByRole('link', { name: 'Check application availability', exact: true }).first(),
  ).toHaveAttribute('href', '/admissions/apply');
  const html = await (await request.get('/')).text();
  expect(html).toContain('Your next chapter.');
  expect(html).not.toContain('No news published yet.');
  expect(html).toContain('href="/news"');
  expect(html).toContain('Explore Programs');
  expect(html).not.toContain('10+ years');
  expect(html).not.toContain('application/ld+json');
  const og = await request.get('/opengraph-image');
  expect(og.status()).toBe(200);
  expect(og.headers()['content-type']).toContain('image/png');
});
test('mobile drawer traps focus, closes with Escape and returns to its trigger', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Open menu' });
  await expect(trigger).toBeEnabled();
  await trigger.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Main navigation' });
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.screenshot({ path: `${output}/mobile-menu.png`, fullPage: true });
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog.getByRole('link', { name: 'Academics', exact: true }).click();
  await expect(page).toHaveURL(/\/academics$/);
  await expect(dialog).not.toBeVisible();
});
test('desktop Academics disclosure closes on Escape with focus return', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('.site-header')).toHaveAttribute('data-enhanced');
  const dropdown = page.locator('.nav-dropdown').first();
  const summary = dropdown.locator('summary');
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(dropdown.locator('.dropdown-panel')).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  await expect(dropdown.locator('.dropdown-panel')).not.toBeVisible();
  await expect(summary).toBeFocused();
});
test('shared dialogs, tabs, tooltip, image retry, notices, toasts and pagination work', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto('/design-system');
  await page.getByRole('button', { name: 'Open dialog', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Example dialog' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Open dialog', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Open confirmation' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('tab', { name: 'Overview' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Details' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel')).toContainText('Details panel');
  await page.locator('.tooltip-wrap').focus();
  await expect(page.getByRole('tooltip')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip')).not.toBeVisible();
  await page.getByRole('button', { name: 'primary', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'primary action' })).toBeVisible();
  await page.getByLabel('Dismiss notification').click();
  await page
    .locator('.component-demo')
    .filter({ hasText: 'Component example' })
    .getByRole('button', { name: 'Dismiss announcement' })
    .click();
  await expect(page.getByText('Component example', { exact: true })).not.toBeVisible();
  await expect(page.locator('header .brand')).toBeFocused();
  await page.reload();
  await expect(page.getByText('Component example', { exact: true })).not.toBeVisible();
  await page
    .locator('.component-demo')
    .filter({ has: page.getByRole('heading', { name: 'Image & lightbox' }) })
    .scrollIntoViewIfNeeded();
  await expect(page.getByRole('button', { name: 'Retry image' })).toBeVisible();
  const recoveredImage = await page.request.get('/opengraph-image');
  let retried = false;
  await page.route('**/missing-demo-image.png?retry=*', async (route) => {
    if (new URL(route.request().url()).searchParams.has('retry')) {
      retried = true;
      await route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: await recoveredImage.body(),
      });
    } else await route.continue();
  });
  await page.getByRole('button', { name: 'Retry image' }).click();
  await expect.poll(() => retried).toBe(true);
  await expect
    .poll(() =>
      page
        .getByAltText('Example unavailable image')
        .evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  await expect(page.getByRole('button', { name: 'Retry image' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Next', exact: true }).click();
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await page.getByRole('link', { name: 'Previous', exact: true }).click();
  await expect(page.getByText('Page 1 of 2')).toBeVisible();
  await page.screenshot({ path: `${output}/components.png`, fullPage: true });
});
test('404 and actual Next error boundary render, and offline feedback is visible', async ({
  page,
  context,
}) => {
  const response = await page.goto('/does-not-exist');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page Not Found', exact: true })).toBeVisible();
  await page.screenshot({ path: `${output}/404.png`, fullPage: true });
  await page.goto('/design-system');
  await page.getByRole('button', { name: 'Test error view' }).click();
  await expect(page.getByRole('heading', { name: 'Let’s try that again.' })).toBeVisible();
  await page.screenshot({ path: `${output}/error.png`, fullPage: true });
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Component review', exact: true })).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText('You’re offline. Reconnect, then retry your request.')).toBeVisible();
  await context.setOffline(false);
});
test('feedback persists through the real API and notification flow', async ({ page }) => {
  await page.goto('/report-a-problem');
  await page.getByLabel('Name (optional)', { exact: true }).fill('Synthetic feedback fixture');
  await page
    .getByLabel('Email for private follow-up', { exact: true })
    .fill(`feedback-${randomUUID()}@example.test`);
  await page.getByLabel('Short subject', { exact: true }).fill('Synthetic website test report');
  await page
    .getByLabel('What happened?', { exact: true })
    .fill('Synthetic local website issue test on /academics.');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Send report' }).click();
  await expect(page.locator('form').getByRole('status')).toContainText('Saved. Reference:', {
    timeout: 20000,
  });
  await expect(page.locator('form').getByRole('status')).toContainText('local Mailpit');
});
test('representative pages pass axe WCAG AA checks', async ({ page }) => {
  test.setTimeout(90000);
  for (const path of ['/', '/contact', '/design-system', '/studio']) {
    await page.goto(path);
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const result = await page.evaluate(async () => {
      const report = await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
      });
      return report.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        nodes: v.nodes.map((n) => n.target),
      }));
    });
    expect(result, path).toEqual([]);
  }
});
test('Web Vitals instrumentation emits local measurements', async ({ page }) => {
  await page.addInitScript(() => {
    window.scottVitals = [];
    window.addEventListener('scott:web-vital', (e) =>
      window.scottVitals.push((e as CustomEvent).detail),
    );
  });
  await page.goto('/');
  await expect
    .poll(() =>
      page.evaluate(() => window.scottVitals.some((m) => m.name === 'FCP' || m.name === 'TTFB')),
    )
    .toBe(true);
  const metrics = await page.evaluate(() => window.scottVitals);
  expect(metrics.every((m) => Number.isFinite(m.value))).toBe(true);
});

test.describe('Modern Scott Home', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/*', (route) => {
      const request = route.request();
      const url = new URL(request.url());
      return ['GET', 'HEAD'].includes(request.method()) &&
        url.origin === homeReviewOrigin &&
        !/\/api\/.*(?:tracking|follow-up|auth|submission|inquir)/i.test(url.pathname)
        ? route.continue()
        : route.abort();
    });
  });

  for (const width of [320, 360, 390, 768, 1024, 1280, 1440, 1536]) {
    test(`hero actions, original photography and coherent lower sections at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: width < 500 ? 844 : 1000 });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      const hero = page.locator('.home-hero--premium');
      await expect(hero.getByRole('heading', { level: 1 })).toHaveText(
        'Your next chapter. Start with Scott.',
      );
      await expect(hero.locator('h1 br')).toHaveCount(0);
      if (width < 768) {
        const lineCount = await hero
          .locator('h1')
          .evaluate(
            (el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight),
          );
        expect(Math.round(lineCount)).toBe(2);
      }
      await expect(hero.locator('.hero-copy .button')).toHaveCount(2);
      await expect(hero.locator('.home-photo-actions .button')).toHaveCount(2);
      await expect(hero.locator('.home-task-rail')).toHaveCount(0);
      for (const [label, href] of [
        ['Explore Programs', '/academics'],
        ['Admissions', '/admissions'],
      ]) {
        const link = hero
          .locator('.home-photo-actions')
          .getByRole('link', { name: label, exact: true });
        await expect(link).toHaveAttribute('href', href);
        const box = (await link.boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeLessThanOrEqual(56);
      }
      const carousel = hero.locator('.campus-carousel');
      await expect(carousel.locator('.campus-slide')).toHaveCount(3);
      const stage = carousel.locator('.campus-slide[data-active] .campus-slide-media');
      const frame = (await stage.boundingBox())!;
      expect(frame.width / frame.height).toBeCloseTo(16 / 9, 2);
      await expect(stage.locator('img')).toHaveCSS('object-fit', 'cover');
      await expect
        .poll(() => stage.locator('img').evaluate((e) => (e as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(0);
      const carouselBox = (await carousel.boundingBox())!;
      const actions = (await hero.locator('.home-photo-actions').boundingBox())!;
      const introduction = (await hero.locator('.home-hero-introduction > p').boundingBox())!;
      expect(actions.y).toBeGreaterThanOrEqual(introduction.y + introduction.height);
      expect(actions.y - introduction.y - introduction.height).toBeLessThanOrEqual(24);
      if (width < 1024) {
        expect(actions.y + actions.height).toBeLessThanOrEqual(carouselBox.y);
      } else {
        expect(actions.x + actions.width).toBeLessThanOrEqual(carouselBox.x);
      }
      await expect(page.getByText(homeFixtureNotice, { exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      const geometry = await page.evaluate(() => {
        const rect = (selector: string) =>
          document.querySelector(selector)!.getBoundingClientRect();
        const shell = rect('.home-hero .shell');
        const story = rect('.home-story .shell');
        const later = rect('.home-programs .shell');
        return {
          width: shell.width,
          x: shell.x,
          aligned: [story.x, later.x],
          heroGap: parseFloat(
            getComputedStyle(document.querySelector('.home-hero--v3 .hero-grid')!).columnGap,
          ),
        };
      });
      for (const x of geometry.aligned) expect(x).toBeCloseTo(geometry.x, 1);
      const learningPhoto = page.locator('.learning-photograph img');
      if (signedHomeFixture) {
        await expect(learningPhoto).toHaveCSS('object-fit', 'contain');
      } else {
        await expect(learningPhoto).toHaveCount(0);
      }
      if (width >= 1280) {
        expect(geometry.width).toBeGreaterThan(width * 0.88);
        expect(geometry.x).toBeLessThan(90);
        expect(geometry.heroGap).toBeGreaterThanOrEqual(32);
        expect(geometry.heroGap).toBeLessThanOrEqual(62);
        expect(Math.abs(frame.width - (geometry.width - geometry.heroGap) * 0.62)).toBeLessThan(4);
        expect(frame.width).toBeLessThanOrEqual(820);
      }
      const preserved = await page
        .locator('main > section')
        .evaluateAll((sections) => sections.map((section) => section.className));
      expect(preserved.filter((name) => !name.includes('home-hero'))).toEqual([
        'section home-story home-learning surface',
        'section home-programs',
        'section gallery-story home-gallery',
        'section home-admissions',
        'section home-inquiry',
      ]);
      await expect(page.locator('.home-inquiry')).toContainText('Questions are a good beginning.');
      await page.screenshot({ path: `${output}/premium-home-${width}-first.png` });
      await page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += 600) {
          scrollTo(0, y);
          await new Promise((done) => setTimeout(done, 35));
        }
        scrollTo(0, 0);
      });
      await page.screenshot({ path: `${output}/premium-home-${width}-full.png`, fullPage: true });
    });
  }

  test('Home actions navigate to their real public destinations', async ({ page }) => {
    for (const [label, path, selector] of [
      ['Explore Programs', '/academics', '.home-photo-actions'],
      ['Admissions', '/admissions', '.home-photo-actions'],
      ['Contact Scott', '/contact', '.home-inquiry'],
    ]) {
      await page.goto('/');
      await expect(page.locator('.site-header')).toHaveAttribute('data-enhanced');
      await page.locator(selector).getByRole('link', { name: label, exact: true }).click();
      await expect(page).toHaveURL(`${homeReviewOrigin}${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    }
  });
});

test('Modern Scott Home high-DPR delivery reaches the original resolution cap without upscaling', async ({
  browser,
}) => {
  const context = await browser.newContext({ deviceScaleFactor: 2, reducedMotion: 'reduce' });
  try {
    await context.route('**/*', (route) => {
      const request = route.request();
      const url = new URL(request.url());
      return request.method() === 'GET' &&
        url.origin === homeReviewOrigin &&
        !/\/api\/.*(?:tracking|auth|submission|inquir)/i.test(url.pathname)
        ? route.continue()
        : route.abort();
    });
    const page = await context.newPage();
    for (const width of [320, 360, 390, 768, 1024, 1280, 1440, 1536]) {
      await page.setViewportSize({ width, height: 960 });
      await page.goto(homeReviewOrigin + '/');
      const carousel = page.locator('.campus-carousel');
      for (let slide = 1; slide <= 3; slide++) {
        await carousel.getByRole('button', { name: new RegExp(`^Show slide ${slide}:`) }).click();
        const image = carousel.locator('.campus-slide[data-active] img');
        const density = await image.evaluate(async (node) => {
          const img = node as HTMLImageElement;
          await img.decode();
          const bitmap = await createImageBitmap(await (await fetch(img.currentSrc)).blob());
          const rect = img.getBoundingClientRect();
          const fit = getComputedStyle(img).objectFit;
          const contentWidth =
            fit === 'contain'
              ? Math.min(rect.width, (rect.height * bitmap.width) / bitmap.height)
              : rect.width;
          const result = {
            ratio: bitmap.width / contentWidth,
            contentWidth,
            decodedWidth: bitmap.width,
          };
          bitmap.close();
          return result;
        });
        // Larger frames cannot create detail absent from the approved native master.
        // Retain the full 2x requirement wherever the original can provide it.
        const nativeWidth = [1280, 1332, 1280][slide - 1]!;
        expect(density.decodedWidth).toBeLessThanOrEqual(nativeWidth);
        expect(density.ratio).toBeGreaterThanOrEqual(
          Math.min(1.98, (nativeWidth / density.contentWidth) * 0.99),
        );
        await expect(image).toHaveAttribute('src', /\/api\/media\/[a-f0-9]+\/optimized\?/);
      }
    }
  } finally {
    await context.close();
  }
});

test('Modern Scott Home no-JS retains its photo, truthful disclosure and real destinations', async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  try {
    await context.route('**/*', (route) => {
      const request = route.request();
      const url = new URL(request.url());
      return ['GET', 'HEAD'].includes(request.method()) &&
        url.origin === homeReviewOrigin &&
        !/\/api\/.*(?:tracking|follow-up|auth|submission|inquir)/i.test(url.pathname)
        ? route.continue()
        : route.abort();
    });
    const page = await context.newPage();
    await page.goto(homeReviewOrigin + '/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Your next chapter. Start with Scott.',
    );
    await expect(page.getByText(homeFixtureNotice, { exact: true })).toBeVisible();
    await expect(page.locator('.campus-slide[data-active] img')).toBeVisible();
    await expect(page.locator('.home-photo-actions .button').first()).toHaveAttribute(
      'href',
      '/academics',
    );
    await page
      .locator('.home-photo-actions')
      .getByRole('link', { name: 'Admissions', exact: true })
      .click();
    await expect(page).toHaveURL(homeReviewOrigin + '/admissions');
  } finally {
    await context.close();
  }
});

async function renderedTypefaces(page: import('@playwright/test').Page, selector: string) {
  const session = await page.context().newCDPSession(page);
  try {
    await session.send('DOM.enable');
    await session.send('CSS.enable');
    const { root } = await session.send('DOM.getDocument');
    const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector });
    const result = (await session.send('CSS.getPlatformFontsForNode', { nodeId })) as {
      fonts: Array<{
        familyName: string;
        postScriptName: string;
        isCustomFont: boolean;
        glyphCount: number;
      }>;
    };
    return result.fonts;
  } finally {
    await session.detach();
  }
}

test.describe('Modern Scott Home typography', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/*', (route) => {
      const request = route.request();
      const url = new URL(request.url());
      return ['GET', 'HEAD'].includes(request.method()) &&
        url.origin === homeReviewOrigin &&
        !/\/api\/.*(?:track|auth|submission|inquir|follow-up)/i.test(url.pathname)
        ? route.continue()
        : route.abort();
    });
  });

  test('real serif, italic and sans glyphs render from self-hosted files without font preloads', async ({
    page,
  }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    for (const [selector, family] of [
      ['h1', /Source Serif/],
      ['.home-hero h1 span', /Source Serif/],
      ['.home-hero-introduction p', /Source Sans/],
    ] as const) {
      const fonts = await renderedTypefaces(page, selector);
      expect(
        fonts.some(
          (font) => font.isCustomFont && font.glyphCount > 0 && family.test(font.familyName),
        ),
      ).toBe(true);
    }
    const italic = await renderedTypefaces(page, '.home-hero h1 span');
    expect(italic.some((font) => /Italic/i.test(font.postScriptName))).toBe(true);
    expect(await page.locator('link[rel="preload"][as="font"]').count()).toBe(0);
    const fonts = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter((e) => /\.woff2/.test(e.name))
        .map((e) => e.name),
    );
    expect(fonts).toHaveLength(3);
    for (const url of fonts) expect(new URL(url).origin).toBe(homeReviewOrigin);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Open menu', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Main navigation' })).toBeVisible();
    const menuFonts = await renderedTypefaces(page, '.mobile-drawer nav a');
    expect(
      menuFonts.some(
        (font) => font.isCustomFont && font.glyphCount > 0 && /Source Sans/.test(font.familyName),
      ),
    ).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Open menu', exact: true })).toBeFocused();
  });

  test('font failure retains readable fallback, real navigation and no mobile overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/*.woff2', (route) => route.abort());
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    expect((await renderedTypefaces(page, 'h1')).every((font) => !font.isCustomFont)).toBe(true);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Your next chapter. Start with Scott.',
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.locator('.home-photo-actions .button').first().click();
    await expect(page).toHaveURL(homeReviewOrigin + '/academics');
    await page.screenshot({ path: `${output}/typography-failed-font-390.png` });
  });

  test('slow font loading remains stable and eventually renders genuine faces', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & { value: number; hadRecentInput: boolean };
          if (!shift.hadRecentInput)
            document.documentElement.dataset.typographyShift = String(
              Number(document.documentElement.dataset.typographyShift ?? 0) + shift.value,
            );
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.route('**/*.woff2', async (route) => {
      expect(new URL(route.request().url()).origin).toBe(homeReviewOrigin);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    expect(
      Number((await page.locator('html').getAttribute('data-typography-shift')) ?? 0),
    ).toBeLessThan(0.1);
    expect((await renderedTypefaces(page, 'h1')).some((font) => font.isCustomFont)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: `${output}/typography-slow-font-390.png` });
  });

  test('editorial studio retains system fonts and does not request public fonts', async ({
    page,
  }) => {
    await page.goto('/studio');
    await page.evaluate(() => document.fonts.ready);
    expect((await renderedTypefaces(page, 'main h1')).every((font) => !font.isCustomFont)).toBe(
      true,
    );
    expect(
      await page.evaluate(
        () => performance.getEntriesByType('resource').filter((e) => /\.woff2/.test(e.name)).length,
      ),
    ).toBe(0);
  });
});
