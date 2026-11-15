import { test, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const evidence = resolve(
  process.env.SCOTT_V3_EVIDENCE_DIR ?? '../../docs/evidence/premium-v3-2026-10-22/interactions',
);
async function guard(page: Page) {
  await page.route('**/*', (route) => {
    const request = route.request(),
      url = new URL(request.url());
    return ['GET', 'HEAD'].includes(request.method()) &&
      url.origin === 'http://127.0.0.1:4600' &&
      !/\/api\/.*(track|auth|submission|inquir|follow-up)/i.test(url.pathname)
      ? route.continue()
      : route.abort();
  });
}
async function ready(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(450);
}
test.beforeEach(async ({ page }) => {
  await mkdir(evidence, { recursive: true });
  await guard(page);
});
test('V3 real academic and photographic card hover, focus and photograph navigation', async ({
  page,
}) => {
  await page.goto('/');
  await ready(page);
  for (const [selector, name] of [
    ['.home-programs .academic-card', 'academic'],
    ['.home-gallery .gallery-card', 'gallery'],
  ]) {
    const card = page.locator(selector).first();
    await card.scrollIntoViewIfNeeded();
    await ready(page);
    await page.mouse.move(1, 1);
    await ready(page);
    await card.screenshot({ path: resolve(evidence, `${name}-default.png`) });
    const link = card.locator('a').first();
    await link.hover();
    await ready(page);
    expect(await card.evaluate((el) => getComputedStyle(el).transform)).toBe(
      'matrix(1, 0, 0, 1, 0, -3)',
    );
    await card.screenshot({ path: resolve(evidence, `${name}-hover.png`) });
    await page.mouse.move(1, 1);
    await link.focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await ready(page);
    expect(await link.evaluate((el) => el.matches(':focus-visible'))).toBe(true);
    if (name === 'gallery')
      expect(await link.evaluate((el) => getComputedStyle(el, '::after').outlineWidth)).toBe('3px');
    else expect(await link.evaluate((el) => getComputedStyle(el).outlineWidth)).toBe('3px');
    await card.screenshot({ path: resolve(evidence, `${name}-focus.png`) });
  }
  const card = page.locator('.home-gallery .gallery-card').first(),
    href = await card.locator('a').getAttribute('href');
  await card.locator('.card-media').scrollIntoViewIfNeeded();
  const photo = (await card.locator('.card-media').boundingBox())!;
  await page.mouse.click(photo.x + photo.width / 2, photo.y + photo.height / 2);
  await expect(page).toHaveURL(`http://127.0.0.1:4600${href}`);
});
test('V3 stretched card keeps failed-image recovery as a separate usable control', async ({
  page,
}) => {
  await page.route('**/api/media/**/optimized?*', (route) => route.abort());
  await page.goto('/');
  const card = page.locator('.home-gallery .gallery-card').first();
  await card.scrollIntoViewIfNeeded();
  const retry = card.getByRole('button', { name: 'Retry image' });
  await expect(retry).toBeVisible();
  expect(await retry.evaluate((el) => el.closest('a') === null)).toBe(true);
  await retry.click();
  await expect(page).toHaveURL('http://127.0.0.1:4600/');
  await expect(card.locator('a')).toHaveCount(1);
});
test('V3 progressive entrances animate once without hiding content or shifting layout', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const native = Element.prototype.animate;
    Element.prototype.animate = function (...args: Parameters<Element['animate']>) {
      const old = JSON.parse(document.documentElement.dataset.v3Reveals ?? '[]') as unknown[];
      old.push({ className: this.className, frames: args[0], options: args[1] });
      document.documentElement.dataset.v3Reveals = JSON.stringify(old);
      return native.apply(this, args);
    };
  });
  await page.goto('/');
  await ready(page);
  const early = JSON.parse(
    (await page.locator('html').getAttribute('data-v3-reveals')) ?? '[]',
  ) as Array<{ className: string }>;
  expect(early.some((event) => event.className.includes('academic-card'))).toBe(false);
  await page.locator('.home-programs').scrollIntoViewIfNeeded();
  await page.waitForTimeout(70);
  const card = page.locator('.home-programs .academic-card').first();
  const natural = await card.evaluate((el) => ({
    top: (el as HTMLElement).offsetTop,
    height: (el as HTMLElement).offsetHeight,
  }));
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      if (
        animation.effect instanceof KeyframeEffect &&
        animation.effect.target instanceof Element &&
        animation.effect.target.matches('.academic-card')
      ) {
        animation.pause();
        animation.currentTime = 140;
      }
    }
  });
  await page.screenshot({ path: resolve(evidence, 'scroll-entry-paused-proof.png') });
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  const events = JSON.parse(
    (await page.locator('html').getAttribute('data-v3-reveals')) ?? '[]',
  ) as Array<{
    className: string;
    frames: Array<{ opacity: number; transform: string }>;
    options: { duration: number; delay: number };
  }>;
  const matching = events.filter((e) => e.className.includes('academic-card'));
  expect(matching.length).toBeGreaterThan(0);
  for (const event of matching) {
    expect(event.options.duration).toBe(360);
    expect([0, 60, 120]).toContain(event.options.delay);
    expect(event.frames[0]!.transform).toBe('translateY(16px)');
  }
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator('.home-programs').scrollIntoViewIfNeeded();
  await ready(page);
  const again = JSON.parse(
    (await page.locator('html').getAttribute('data-v3-reveals')) ?? '[]',
  ) as typeof events;
  expect(again.filter((e) => e.className.includes('academic-card'))).toHaveLength(matching.length);
  expect(
    await card.evaluate((el) => ({
      top: (el as HTMLElement).offsetTop,
      height: (el as HTMLElement).offsetHeight,
    })),
  ).toEqual(natural);
});
test('V3 reduced motion and no-JavaScript keep content, images and real actions visible', async ({
  page,
  browser,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('.home-programs').scrollIntoViewIfNeeded();
  const link = page.locator('.home-programs .academic-card a').first();
  await link.hover();
  expect(
    await link
      .locator('..')
      .locator('..')
      .evaluate((el) => getComputedStyle(el).transform),
  ).toBe('none');
  expect(
    await page.evaluate(
      () =>
        document
          .getAnimations()
          .filter(
            (a) =>
              a.effect instanceof KeyframeEffect &&
              a.effect.target instanceof Element &&
              a.effect.target.matches('.academic-card'),
          ).length,
    ),
  ).toBe(0);
  const ctx = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  try {
    const plain = await ctx.newPage();
    await guard(plain);
    await plain.goto('http://127.0.0.1:4600/');
    await expect(plain.locator('.home-story')).toContainText('Learning with purpose.');
    await expect(plain.locator('.home-gallery .gallery-card').first()).toBeVisible();
    await expect(plain.locator('.campus-slide[data-active] img')).toBeVisible();
    await plain.locator('.home-photo-actions a').first().click();
    await expect(plain).toHaveURL('http://127.0.0.1:4600/academics');
  } finally {
    await ctx.close();
  }
});
test('V3 public surfaces are consistent while informational people and studio stay static', async ({
  page,
}) => {
  await page.goto('/');
  expect(
    await page.locator('.desktop-admission').evaluate((el) => getComputedStyle(el).backgroundColor),
  ).toBe('rgba(0, 0, 0, 0)');
  for (const route of ['/about', '/faculty']) {
    await page.goto(route);
    const profile = page.locator('.people-profile').first();
    await profile.scrollIntoViewIfNeeded();
    await ready(page);
    const before = await profile.evaluate((el) => getComputedStyle(el).boxShadow);
    await profile.hover();
    await ready(page);
    expect(await profile.evaluate((el) => getComputedStyle(el).boxShadow)).toBe(before);
    expect(await profile.evaluate((el) => getComputedStyle(el).cursor)).toBe('auto');
    await expect(profile.locator('a')).toHaveCount(0);
  }
  await page.goto('/studio');
  await ready(page);
  expect(
    await page
      .locator('body')
      .evaluate((el) => getComputedStyle(el).getPropertyValue('--public-card-radius').trim()),
  ).toBe('');
  expect(
    await page.evaluate(
      () => performance.getEntriesByType('resource').filter((e) => /\.woff2/.test(e.name)).length,
    ),
  ).toBe(0);
  expect(
    await page.locator('.desktop-admission').evaluate((el) => getComputedStyle(el).backgroundColor),
  ).toBe('rgb(23, 107, 157)');
});
test('V3 all major public layouts reflow and preserve readable enlarged text', async ({ page }) => {
  test.setTimeout(150000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [320, 640]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [
      '/',
      '/about',
      '/faculty',
      '/academics',
      '/gallery',
      '/admissions',
      '/contact',
      '/faq',
      '/news',
      '/careers',
      '/portal',
      '/privacy',
      '/terms',
      '/admissions/apply',
      '/admissions/track',
      '/report-a-problem',
    ]) {
      await page.goto(path);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        path + ' ' + width,
      ).toBe(true);
    }
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const path of [
    '/',
    '/about',
    '/faculty',
    '/academics',
    '/gallery',
    '/admissions',
    '/contact',
  ]) {
    await page.goto(path);
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      path + ' enlarged',
    ).toBe(true);
  }
});
test('V3 short-height mobile menu, touch actions and disclosure remain usable', async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 390, height: 568 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open menu', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Main navigation' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open menu', exact: true })).toBeFocused();
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 568 },
  });
  try {
    const touch = await context.newPage();
    await guard(touch);
    await touch.goto('http://127.0.0.1:4600/');
    await touch
      .locator('.home-photo-actions')
      .getByRole('link', { name: 'Admissions', exact: true })
      .tap();
    await expect(touch).toHaveURL('http://127.0.0.1:4600/admissions');
  } finally {
    await context.close();
  }
});
