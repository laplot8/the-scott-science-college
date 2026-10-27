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
  await expect(carousel(page).getByRole('button', { name: 'Pause slideshow' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() =>
    [...document.querySelectorAll<HTMLImageElement>('.campus-carousel img')].every(
      (i) => i.complete && i.naturalWidth > 0,
    ),
  );
}
async function clocked(page: Page) {
  await load(page);
  await carousel(page).getByRole('button', { name: 'Pause slideshow' }).click();
  await carousel(page)
    .getByRole('button', { name: /^Show slide 1:/ })
    .click();
  await page.clock.install();
  await carousel(page).getByRole('button', { name: 'Play slideshow' }).click();
  await page.getByRole('heading', { level: 1 }).evaluate((el) => {
    (el as HTMLElement).tabIndex = -1;
    (el as HTMLElement).focus();
  });
  await page.mouse.move(1, 1);
}
for (const width of [320, 360, 390, 768, 1024, 1440]) {
  test(`Home slideshow responsive framing and accessible controls at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width < 500 ? 844 : 1000 });
    await load(page);
    await carousel(page).getByRole('button', { name: 'Pause slideshow' }).click();
    await carousel(page)
      .getByRole('button', { name: /^Show slide 1:/ })
      .click();
    await page.waitForTimeout(650);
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
        controls: [...el.querySelectorAll('.carousel-controls button')].map((button) => ({
          name: button.getAttribute('aria-label'),
          ...rect(button),
        })),
        transition: getComputedStyle(el.querySelector('.campus-slide')!).transitionDuration,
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
    expect(metrics.transition).toBe('0.6s, 0.6s');
    expect(metrics.destinations).toEqual(['/gallery', '/academics', '/admissions']);
    expect(metrics.images.every((image) => image.decoded)).toBe(true);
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
test('three-second automatic loop is silent and holds stable geometry', async ({ page }) => {
  await clocked(page);
  const box = await carousel(page).boundingBox();
  await page.clock.runFor(2999);
  await expect(current(page)).toHaveAttribute('aria-label', /^1 of 3:/);
  await page.clock.runFor(1);
  await expect(current(page)).toHaveAttribute('aria-label', /^2 of 3:/);
  await page.clock.runFor(3000);
  await expect(current(page)).toHaveAttribute('aria-label', /^3 of 3:/);
  await page.clock.runFor(3000);
  await expect(current(page)).toHaveAttribute('aria-label', /^1 of 3:/);
  expect(await carousel(page).boundingBox()).toEqual(box);
  await expect(carousel(page).getByRole('status')).toHaveText(/1 of 3:/); // Only the manual reset was announced.
});
test('manual arrows and current dot restart a full interval', async ({ page }) => {
  await clocked(page);
  await page.clock.runFor(2500);
  await carousel(page).getByRole('button', { name: 'Next slide' }).click();
  await page.mouse.move(1, 1);
  await page.getByRole('heading', { level: 1 }).focus();
  await page.clock.runFor(2999);
  await expect(current(page)).toHaveAttribute('aria-label', /^2 of 3:/);
  await page.clock.runFor(1);
  await expect(current(page)).toHaveAttribute('aria-label', /^3 of 3:/);
  await carousel(page)
    .getByRole('button', { name: /^Show slide 3:/ })
    .click();
  await page.mouse.move(1, 1);
  await page.getByRole('heading', { level: 1 }).focus();
  await page.clock.runFor(2999);
  await expect(current(page)).toHaveAttribute('aria-label', /^3 of 3:/);
  await page.clock.runFor(1);
  await expect(current(page)).toHaveAttribute('aria-label', /^1 of 3:/);
});
test('Pause persists, hover and focus suspend, and Play resumes without moving focus', async ({
  page,
}) => {
  await clocked(page);
  await carousel(page).hover();
  await page.clock.runFor(9000);
  await expect(current(page)).toHaveAttribute('aria-label', /^1 of 3:/);
  await page.mouse.move(1, 1);
  const next = carousel(page).getByRole('button', { name: 'Next slide' });
  await next.focus();
  await page.clock.runFor(9000);
  await expect(next).toBeFocused();
  await expect(current(page)).toHaveAttribute('aria-label', /^1 of 3:/);
  await carousel(page).getByRole('button', { name: 'Pause slideshow' }).click();
  await page.mouse.move(1, 1);
  await page.getByRole('heading', { level: 1 }).focus();
  await page.clock.runFor(9000);
  await expect(current(page)).toHaveAttribute('aria-label', /^1 of 3:/);
  await carousel(page).getByRole('button', { name: 'Play slideshow' }).click();
  await page.mouse.move(1, 1);
  await page.getByRole('heading', { level: 1 }).focus();
  await page.clock.runFor(3000);
  await expect(current(page)).toHaveAttribute('aria-label', /^2 of 3:/);
});
test('reduced motion disables rotation and animation while keyboard controls remain usable', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const play = carousel(page).getByRole('button', { name: 'Play slideshow' });
  await expect(play).toBeDisabled();
  await page.clock.install();
  await page.clock.runFor(15000);
  await expect(current(page)).toHaveAttribute('aria-label', /^1 of 3:/);
  expect(await current(page).evaluate((el) => getComputedStyle(el).transitionDuration)).toBe('0s');
  await carousel(page).getByRole('button', { name: 'Next slide' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(current(page)).toHaveAttribute('aria-label', /^2 of 3:/);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  expect(await page.locator(':focus').evaluate((el) => el.matches(':focus-visible'))).toBe(true);
  await carousel(page).screenshot({ path: resolve(evidence, 'keyboard-focus.png') });
});
test('visibility handler cancels hidden-tab rotation and resumes without catching up', async ({
  page,
}) => {
  await clocked(page);
  await page.clock.runFor(2500);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(30000);
  await expect(current(page)).toHaveAttribute('aria-label', /^1 of 3:/);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'visibilityState');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(2999);
  await expect(current(page)).toHaveAttribute('aria-label', /^1 of 3:/);
  await page.clock.runFor(1);
  await expect(current(page)).toHaveAttribute('aria-label', /^2 of 3:/);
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
