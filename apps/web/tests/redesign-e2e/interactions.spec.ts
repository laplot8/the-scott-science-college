import { test, expect } from '@playwright/test';
import { resolve } from 'node:path';
const output = resolve(
  `${process.env.SCOTT_REDESIGN_EVIDENCE_ROOT ?? '../../docs/evidence/redesign'}/after`,
);
const origin = process.env.SCOTT_REDESIGN_ORIGIN ?? 'http://127.0.0.1:3000';
test.skip(
  process.env.SCOTT_REDESIGN_BASELINE === '1',
  'Interaction acceptance follows implementation.',
);

test('approved content, legacy program redirects and private routes retain release boundaries', async ({
  request,
}) => {
  const programs = await (await request.get('/api/programs?limit=24')).json();
  const faculty = await (await request.get('/api/faculty?limit=24')).json();
  const gallery = await (await request.get('/api/gallery?limit=24')).json();
  expect(programs.data.total).toBe(12);
  expect(faculty.data.total).toBe(29);
  expect(gallery.data.total).toBe(17);
  expect(gallery.data.albums).toHaveLength(4);
  const legacy = await request.get('/academics/f-sc-pre-medical', { maxRedirects: 0 });
  expect(legacy.status()).toBe(308);
  expect(legacy.headers().location).toContain('/academics?');
  expect((await request.get('/academics/bs-english')).status()).toBe(404);
  expect((await request.get('/news/unpublished-redesign-check')).status()).toBe(404);
  expect((await request.get('/careers/unpublished-redesign-check')).status()).toBe(404);
  expect((await request.get('/api/editor/inquiries')).status()).toBe(401);
  expect((await request.get('/api/editor/recruitment')).status()).toBe(401);
});

test('sticky header, desktop disclosure and mobile modal preserve position, focus and scrolling', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/');
  await expect(page.locator('main h1')).toBeVisible();
  await expect(page.locator('.site-header [role="status"]')).toHaveCount(0);
  await page.screenshot({
    path: `${output}/${info.project.name}-home-desktop-viewport.png`,
    caret: 'initial',
  });
  await page.evaluate(() => window.scrollTo(0, 1000));
  await expect
    .poll(() =>
      page.locator('.site-header').evaluate((el) => Math.round(el.getBoundingClientRect().top)),
    )
    .toBe(0);
  await expect(page.locator('.site-header')).toHaveAttribute('data-scrolled', 'true');
  const summary = page.locator('.nav-dropdown summary');
  await summary.click();
  await expect(page.locator('.dropdown-panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(summary).toBeFocused();
  await summary.click();
  await page
    .getByRole('navigation', { name: 'Main', exact: true })
    .getByRole('link', { name: 'Contact', exact: true })
    .focus();
  await expect(page.locator('.dropdown-panel')).not.toBeVisible();
  await summary.click();
  await page.locator('.dropdown-panel').getByRole('link', { name: 'Meet the faculty' }).click();
  await expect(page).toHaveURL(/\/faculty$/);
  await expect(summary).toHaveClass('active');
  await expect(page.locator('.dropdown-panel')).not.toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  const trigger = page.getByRole('button', { name: 'Open menu' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Main navigation' });
  await expect(dialog).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe(
    'hidden',
  );
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.screenshot({
    path: `${output}/${info.project.name}-mobile-navigation.png`,
    caret: 'initial',
  });
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).not.toBe(
    'hidden',
  );
  await trigger.click();
  await dialog.getByRole('link', { name: 'Faculty', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await trigger.click();
  await dialog.getByRole('link', { name: 'Academics', exact: true }).click();
  await expect(page).toHaveURL(/\/academics$/);
  await expect(dialog).not.toBeVisible();
  await trigger.click();
  await page.setViewportSize({ width: 1440, height: 960 });
  await expect(dialog).not.toBeVisible();
  await page.goto('/about');
  await page.getByRole('link', { name: 'Mission & vision', exact: true }).click();
  await expect
    .poll(() => page.locator('#purpose').evaluate((el) => el.getBoundingClientRect().top))
    .toBeGreaterThan(88);
  await page.getByRole('button', { name: 'Back to top', exact: true }).click();
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(0);
  await expect(page.locator('#main')).toBeFocused();
});

test('section entrances run once and reduced motion cancels active effects', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    const animate = Element.prototype.animate;
    const records: string[] = [];
    Object.defineProperty(window, 'scottMotionRecords', { value: records });
    const observed: string[] = [];
    Object.defineProperty(window, 'scottMotionObserved', { value: observed });
    const Observer = window.IntersectionObserver;
    window.IntersectionObserver = class extends Observer {
      observe(target: Element) {
        observed.push(target.id || target.className);
        super.observe(target);
      }
    };
    Element.prototype.animate = function (keyframes, options) {
      records.push(this.id || this.className);
      return animate.call(this, keyframes, options);
    };
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  const card = page.locator('.home-programs .academic-card').first();
  const id = await card.getAttribute('id');
  await expect
    .poll(() =>
      page.evaluate(
        (key) => (Reflect.get(window, 'scottMotionObserved') as string[]).includes(key!),
        id,
      ),
    )
    .toBe(true);
  const count = () =>
    page.evaluate((key) => {
      const records = Reflect.get(window, 'scottMotionRecords') as string[];
      return records.filter((value) => value === key).length;
    }, id);
  await card.scrollIntoViewIfNeeded();
  await expect.poll(count).toBe(1);
  await page.evaluate(() => window.scrollTo(0, 0));
  await card.scrollIntoViewIfNeeded();
  await expect.poll(count).toBe(1);
  await page.locator('.home-gallery .editorial-card').first().scrollIntoViewIfNeeded();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect
    .poll(() =>
      page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length),
    )
    .toBe(0);
});

test('gallery direct opening, thumbnails, arrows, swipe, Escape and focus return work', async ({
  page,
}, info) => {
  await page.goto('/gallery/scott-farewell');
  const trigger = page.getByRole('button', { name: /^Open photograph:/ }).first();
  await trigger.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const thumbs = dialog.locator('.lightbox-thumbnails button');
  expect(await thumbs.count()).toBeGreaterThan(1);
  await thumbs.nth(1).click();
  await expect(thumbs.nth(1)).toHaveAttribute('aria-current', 'true');
  await expect(dialog.locator('.lightbox-controls')).toContainText('2 of');
  await page.keyboard.press('ArrowLeft');
  await expect(thumbs.first()).toHaveAttribute('aria-current', 'true');
  await dialog
    .locator('.lightbox-stage')
    .dispatchEvent('pointerdown', { pointerType: 'touch', clientX: 300, clientY: 100 });
  await dialog
    .locator('.lightbox-stage')
    .dispatchEvent('pointerup', { pointerType: 'touch', clientX: 100, clientY: 100 });
  await expect(thumbs.nth(1)).toHaveAttribute('aria-current', 'true');
  await page.screenshot({
    path: `${output}/${info.project.name}-gallery-lightbox.png`,
    caret: 'initial',
  });
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

test('reduced motion, wide screens and server content without JavaScript remain usable', async ({
  page,
  browser,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  await page.locator('.site-footer').scrollIntoViewIfNeeded();
  expect(
    await page.evaluate(
      () => document.getAnimations().filter((a) => a.playState === 'running').length,
    ),
  ).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({
    path: `${output}/${info.project.name}-wide-reduced-motion.png`,
    fullPage: true,
    caret: 'initial',
  });
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 1440, height: 960 },
  });
  const nojs = await context.newPage();
  await nojs.goto(`${origin}/`);
  await expect(nojs.locator('main h1')).toBeVisible();
  await expect(nojs.getByText('F.Sc. Pre-Medical', { exact: true })).toBeVisible();
  expect(await nojs.locator('main').evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
  await nojs.locator('.nav-dropdown summary').click();
  await expect(nojs.locator('.dropdown-panel')).toBeVisible();
  for (const route of ['/about', '/academics', '/news', '/faq']) {
    await nojs.goto(`${origin}${route}`);
    await expect(nojs.locator('main h1')).toBeVisible();
  }
  await nojs.setViewportSize({ width: 390, height: 844 });
  await nojs.locator('.nojs-navigation summary').click();
  await nojs
    .getByRole('navigation', { name: 'College navigation without JavaScript' })
    .getByRole('link', { name: 'Academics', exact: true })
    .click();
  await expect(nojs).toHaveURL(/\/academics$/);
  await expect(nojs.locator('main h1')).toBeVisible();
  await context.close();
});

test('URL-driven searches reset visible controls and gated forms remain honest', async ({
  page,
}) => {
  await page.goto('/faq?q=scholarship');
  await expect(page.getByRole('searchbox', { name: 'Search questions' })).toHaveValue(
    'scholarship',
  );
  await page.getByRole('link', { name: 'Clear search', exact: true }).click();
  await expect(page.getByRole('searchbox', { name: 'Search questions' })).toHaveValue('');
  await expect(page).toHaveURL(/\/faq$/);
  await expect(page.locator('.reactive-collection')).toHaveAttribute('aria-busy', 'false');
  await page.goto('/news?q=example');
  await expect(page.getByRole('searchbox', { name: 'Search news' })).toHaveValue('example');
  const reset = page.getByRole('link', { name: /clear.*filter|clear.*search|all news/i }).first();
  if (await reset.count()) {
    await reset.click();
    await expect(page.getByRole('searchbox', { name: 'Search news' })).toHaveValue('');
    await expect(page).toHaveURL(/\/news$/);
    await expect(page.locator('.reactive-collection')).toHaveAttribute('aria-busy', 'false');
  }
  await page.goto('/admissions/apply');
  await expect(page.getByRole('textbox', { name: /student name/i })).toHaveCount(0);
  await page.goto('/contact');
  await page.getByRole('button', { name: /send inquiry/i }).click();
  await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible();
});
