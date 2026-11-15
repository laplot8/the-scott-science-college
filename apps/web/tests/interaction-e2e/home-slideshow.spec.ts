import { test as base, expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const evidence = resolve(
  process.env.SCOTT_SLIDESHOW_EVIDENCE ?? '../../docs/evidence/home-slideshow',
);
const test = base.extend<{ readOnly: void }>({
  readOnly: [
    async ({ context, baseURL }, use) => {
      const mutations: string[] = [];
      await context.route('**/*', (route) => {
        const request = route.request(),
          url = new URL(request.url());
        if (!['GET', 'HEAD'].includes(request.method())) mutations.push(request.method());
        return ['GET', 'HEAD'].includes(request.method()) &&
          url.origin === baseURL &&
          (!url.pathname.startsWith('/api/') || url.pathname.startsWith('/api/media/'))
          ? route.continue()
          : route.abort();
      });
      await mkdir(evidence, { recursive: true });
      await use();
      expect(mutations).toEqual([]);
    },
    { auto: true },
  ],
});
const carousel = (page: Page) => page.getByRole('region', { name: 'Explore Scott' });
const current = (page: Page) => carousel(page).locator('.campus-slide[data-active]');
async function load(page: Page) {
  await page.goto('/');
  await expect(carousel(page).getByRole('button', { name: 'Next slide' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect
    .poll(() =>
      carousel(page)
        .locator('img')
        .evaluateAll((images) =>
          images.every(
            (image) =>
              image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0,
          ),
        ),
    )
    .toBe(true);
}
for (const width of [320, 360, 390, 768, 1024, 1440]) {
  test(`Home slideshow responsive framing and accessible controls at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width < 500 ? 844 : 1000 });
    await load(page);
    await carousel(page).getByRole('button', { name: 'Pause slideshow' }).click();
    const metrics = await carousel(page).evaluate((el) => {
      const rect = (element: Element) => {
        const r = element.getBoundingClientRect();
        return { x: r.x, y: r.y + scrollY, width: r.width, height: r.height };
      };
      return {
        viewport: innerWidth,
        carousel: rect(el),
        overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
        slides: [...el.querySelectorAll('.campus-slide')].map((slide) => ({
          ...rect(slide),
          media: rect(slide.querySelector('.campus-slide-media')!),
          fit: slide.querySelector('.campus-slide-media')?.getAttribute('data-fit'),
          hidden: slide.getAttribute('aria-hidden'),
          inert: slide.hasAttribute('inert'),
        })),
        controls: [...el.querySelectorAll('.carousel-rotation, .carousel-controls button')].map(
          (button) => ({
            name: button.getAttribute('aria-label'),
            ...rect(button),
          }),
        ),
        transition: getComputedStyle(
          el.querySelector('.campus-slide[data-active] .campus-slide-media')!,
        ).transitionDuration,
        destinations: [...el.querySelectorAll('figcaption a')].map((link) =>
          link.getAttribute('href'),
        ),
        images: [...el.querySelectorAll<HTMLImageElement>('img')].map((image) => ({
          src: image.getAttribute('src'),
          currentSrc: image.currentSrc,
          decoded: image.complete && image.naturalWidth > 0,
        })),
      };
    });
    expect(metrics.overflow).toBe(0);
    expect(metrics.slides).toHaveLength(3);
    expect(metrics.slides.map((s) => s.fit)).toEqual(['cover', 'contain', 'cover']);
    expect(metrics.controls).toHaveLength(6);
    for (const control of metrics.controls) {
      expect(control.width).toBeGreaterThanOrEqual(44);
      expect(control.height).toBeGreaterThanOrEqual(44);
      expect(control.x).toBeGreaterThanOrEqual(0);
      expect(control.x + control.width).toBeLessThanOrEqual(width);
    }
    for (const slide of metrics.slides)
      expect(Math.abs(slide.media.width / slide.media.height - 16 / 9)).toBeLessThan(0.001);
    expect(metrics.transition).toBe('0.6s');
    expect(metrics.destinations).toEqual(['/gallery', '/academics', '/admissions']);
    expect(metrics.images).toHaveLength(2);
    expect(metrics.images.every((image) => image.decoded)).toBe(true);
    await carousel(page)
      .getByRole('button', { name: /^Show slide 3:/ })
      .click();
    await expect(current(page).locator('img')).toBeVisible();
    await expect
      .poll(() =>
        current(page)
          .locator('img')
          .evaluate((img) => (img as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0);
    await carousel(page)
      .getByRole('button', { name: /^Show slide 1:/ })
      .click();
    await test.info().attach('layout', {
      body: JSON.stringify(metrics, null, 2),
      contentType: 'application/json',
    });
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const axe = await page.evaluate(async () =>
      window.axe.run('.campus-carousel', {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
      }),
    );
    expect(axe.violations).toEqual([]);
    await test.info().attach('axe', {
      body: JSON.stringify({ violations: axe.violations, passes: axe.passes.length }),
      contentType: 'application/json',
    });
    await carousel(page).screenshot({ path: resolve(evidence, `carousel-${width}.png`) });
    if ([390, 1440].includes(width)) {
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({ path: resolve(evidence, `home-${width}.png`) });
      await page.screenshot({ path: resolve(evidence, `home-full-${width}.png`), fullPage: true });
    }
  });
}
for (const width of [390, 1440]) {
  test(`autoplay advances at three seconds without changing geometry at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 950 });
    const start = new Date('2026-11-10T12:00:00Z');
    await page.clock.install({ time: start });
    await page.clock.pauseAt(new Date(start.getTime() + 1000));
    await load(page);
    const box = await carousel(page).boundingBox();
    await page.clock.runFor(2999);
    await expect(current(page)).toHaveAttribute('aria-label', /^1 of 3:/);
    await page.clock.runFor(1);
    await expect(current(page)).toHaveAttribute('aria-label', /^2 of 3:/);
    await page.clock.runFor(3000);
    await expect(current(page)).toHaveAttribute('aria-label', /^3 of 3:/);
    await page.clock.runFor(3000);
    await expect(current(page)).toHaveAttribute('aria-label', /^1 of 3:/);
    await expect(carousel(page).getByRole('status')).toHaveAttribute('aria-live', 'off');
    expect(await carousel(page).boundingBox()).toEqual(box);
  });
}

test('hover holds rotation, and keyboard focus requires explicit restart', async ({ page }) => {
  const start = new Date('2026-11-10T12:00:00Z');
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 1000));
  await load(page);
  await carousel(page).dispatchEvent('pointerover', { pointerType: 'mouse' });
  await page.clock.runFor(6000);
  await expect(current(page)).toHaveAttribute('aria-label', /^1 of 3:/);
  await carousel(page).dispatchEvent('pointerout', { pointerType: 'mouse' });
  await carousel(page).focus();
  await expect(carousel(page).getByRole('button', { name: 'Play slideshow' })).toBeVisible();
  await page.clock.runFor(6000);
  await expect(current(page)).toHaveAttribute('aria-label', /^1 of 3:/);
  await carousel(page)
    .getByRole('button', { name: 'Play slideshow' })
    .evaluate((button) => (button as HTMLButtonElement).click());
  await page.clock.runFor(3000);
  await expect(current(page)).toHaveAttribute('aria-label', /^2 of 3:/);
});

test('Previous and Next wrap, dots select directly, and changes are announced', async ({
  page,
}) => {
  await load(page);
  const next = carousel(page).getByRole('button', { name: 'Next slide' });
  await carousel(page).getByRole('button', { name: 'Previous slide' }).click();
  await expect(current(page)).toHaveAttribute('aria-label', /^3 of 3:/);
  await next.click();
  await expect(current(page)).toHaveAttribute('aria-label', /^1 of 3:/);
  const second = carousel(page).getByRole('button', { name: /^Show slide 2:/ });
  await second.click();
  await expect(second).toHaveAttribute('aria-current', 'true');
  await expect(current(page)).toHaveAttribute('aria-label', /^2 of 3:/);
  await expect(carousel(page).getByRole('status')).toHaveText(/2 of 3:/);
  await expect(second).toBeFocused();
});
test('keyboard navigation keeps focus visible when a slide link becomes inert', async ({
  page,
}) => {
  await load(page);
  await current(page).getByRole('link').focus();
  await page.keyboard.press('ArrowRight');
  await expect(current(page)).toHaveAttribute('aria-label', /^2 of 3:/);
  await expect(carousel(page)).toBeFocused();
  await expect(current(page).getByRole('link')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(carousel(page).getByRole('button', { name: 'Play slideshow' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(current(page).getByRole('link')).toBeFocused();
  expect(await page.locator(':focus').evaluate((el) => el.matches(':focus-visible'))).toBe(true);
});
test('reduced motion disables animation while keyboard controls remain usable', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await load(page);
  await expect(carousel(page).getByRole('button', { name: /slideshow/ })).toHaveCount(0);
  await page.waitForTimeout(3100);
  await expect(current(page)).toHaveAttribute('aria-label', /^1 of 3:/);
  await expect(current(page).locator('.campus-slide-media')).toHaveCSS('transition-duration', '0s');
  await carousel(page).getByRole('button', { name: 'Next slide' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(current(page)).toHaveAttribute('aria-label', /^2 of 3:/);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  expect(await page.locator(':focus').evaluate((el) => el.matches(':focus-visible'))).toBe(true);
  await carousel(page).screenshot({ path: resolve(evidence, 'keyboard-focus.png') });
});
test('visibility changes and time do not advance a manually selected slide', async ({ page }) => {
  await page.clock.install();
  await load(page);
  await carousel(page).getByRole('button', { name: 'Next slide' }).click();
  for (const state of ['hidden', 'visible']) {
    await page.evaluate((visibilityState) => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: visibilityState,
      });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
    await page.clock.runFor(30_000);
    await expect(current(page)).toHaveAttribute('aria-label', /^2 of 3:/);
  }
});
test.describe('touch navigation', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('a horizontal swipe advances, and a dot remains tappable', async ({ page, context }) => {
    await load(page);
    const image = current(page).locator('.campus-slide-media');
    await image.scrollIntoViewIfNeeded();
    const box = await image.boundingBox();
    expect(box).not.toBeNull();
    const x = Math.round(box!.x + box!.width * 0.7);
    const y = Math.round(box!.y + box!.height * 0.5);
    const session = await context.newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x - 90, y }],
    });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(current(page)).toHaveAttribute('aria-label', /^2 of 3:/);
    await carousel(page)
      .getByRole('button', { name: /^Show slide 1:/ })
      .tap();
    await expect(current(page)).toHaveAttribute('aria-label', /^1 of 3:/);
  });
});
test('server-rendered first photograph and destination remain usable without JavaScript', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  await context.route('**/*', (route) =>
    route.request().method() === 'GET' &&
    route
      .request()
      .url()
      .startsWith(baseURL + '/') &&
    !/\/api\/(?!media\/)/.test(new URL(route.request().url()).pathname)
      ? route.continue()
      : route.abort(),
  );
  const page = await context.newPage();
  await page.goto(baseURL!);
  await expect(current(page).getByRole('link')).toHaveAttribute('href', '/gallery');
  await expect(current(page).locator('img')).toBeVisible();
  await expect(carousel(page).getByRole('button')).toHaveCount(0);
  await context.close();
});
