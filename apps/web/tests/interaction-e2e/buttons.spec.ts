import { test, expect, type Locator, type Page } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const phase = process.env.SCOTT_INTERACTION_PHASE ?? 'after';
const after = phase === 'after';
const evidence = resolve(
  process.env.SCOTT_INTERACTION_EVIDENCE_DIR ?? '../../docs/evidence/premium-buttons-2026-10-20',
  phase,
);

async function guard(page: Page) {
  await page.route('**/*', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    // The tracking status GET updates a rate bucket; it is deliberately excluded.
    if (!['GET', 'HEAD'].includes(request.method()) || url.pathname.includes('/tracking'))
      throw Error('Interaction regression attempted a non-read-only request.');
    return url.origin === 'http://127.0.0.1:4600' || url.protocol === 'data:'
      ? route.continue()
      : route.abort();
  });
}
async function settle(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForTimeout(300);
}
async function style(node: Locator) {
  return node.evaluate((element) => {
    const css = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const svg = element.querySelector('svg');
    return {
      background: css.backgroundColor,
      color: css.color,
      border: css.borderColor,
      radius: css.borderRadius,
      shadow: css.boxShadow,
      transform: css.transform,
      transition: css.transitionDuration,
      outline: css.outlineStyle,
      outlineWidth: css.outlineWidth,
      outlineColor: css.outlineColor,
      width: rect.width,
      height: rect.height,
      x: rect.x,
      y: rect.y,
      iconTransform: svg ? getComputedStyle(svg).transform : null,
    };
  });
}
test.beforeEach(async ({ page }) => {
  await mkdir(evidence, { recursive: true });
  await guard(page);
});

test('desktop CTA default, hover, pressed and real keyboard focus states', async ({ page }) => {
  await page.goto('/');
  const primary = page.locator('.home-photo-actions .button').nth(0);
  const secondary = page.locator('.home-photo-actions .button').nth(1);
  await expect(primary).toHaveAttribute('href', '/academics');
  await expect(secondary).toHaveAttribute('href', '/admissions');
  await settle(page);
  const observations: Record<string, unknown> = {
    browser: page.context().browser()!.version(),
    phase,
  };
  observations.primaryDefault = await style(primary);
  observations.secondaryDefault = await style(secondary);
  if (after) {
    expect((await style(primary)).background).toBe('rgb(23, 107, 157)');
    expect((await style(primary)).color).toBe('rgb(255, 255, 255)');
  }
  await page.screenshot({
    path: resolve(evidence, 'desktop-1440-default.png'),
    animations: 'disabled',
  });
  const neighbor = await secondary.boundingBox();
  for (const [name, node] of [
    ['primary', primary],
    ['secondary', secondary],
  ] as const) {
    await node.hover();
    await settle(page);
    const hover = await style(node);
    if (name === 'primary') expect((await secondary.boundingBox())!.y).toBeCloseTo(neighbor!.y, 1);
    observations[`${name}Hover`] = hover;
    await page.screenshot({
      path: resolve(evidence, `desktop-1440-${name}-hover.png`),
      animations: 'disabled',
    });
    if (after) {
      expect(hover.radius).toBe('16px');
      expect(hover.transform).toBe('matrix(1, 0, 0, 1, 0, -2)');
      expect(hover.iconTransform).toBe('matrix(1, 0, 0, 1, 2, -2)');
      expect(hover.background).toBe(name === 'primary' ? 'rgb(21, 54, 74)' : 'rgb(234, 242, 245)');
    }
    await page.mouse.down();
    await settle(page);
    observations[`${name}Pressed`] = await style(node);
    if (after) expect((await style(node)).transform).toBe('matrix(1, 0, 0, 1, 0, 0)');
    await page.screenshot({
      path: resolve(evidence, `desktop-1440-${name}-pressed.png`),
      animations: 'disabled',
    });
    await page.mouse.move(1, 1);
    await page.mouse.up();
    await settle(page);
  }
  expect((await secondary.boundingBox())!.y).toBeCloseTo(neighbor!.y, 1);
  await secondary.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(primary).toBeFocused();
  for (const [name, node] of [
    ['primary', primary],
    ['secondary', secondary],
  ] as const) {
    await expect(node).toBeFocused();
    expect(await node.evaluate((el) => el.matches(':focus-visible'))).toBe(true);
    observations[`${name}Focus`] = await style(node);
    expect((await style(node)).outlineWidth).toBe('3px');
    await page.screenshot({
      path: resolve(evidence, `desktop-1440-${name}-focus.png`),
      animations: 'disabled',
    });
    await page.keyboard.press('Tab');
  }
  await writeFile(resolve(evidence, 'desktop-states.json'), JSON.stringify(observations, null, 2));
});

for (const width of [320, 360, 390, 768, 1024, 1280, 1440, 1536]) {
  test(`Home controls, photographic framing and accessibility at ${width}px`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: 960 });
    await page.goto('/');
    await settle(page);
    const buttons = page.locator('.home-photo-actions .button');
    const observations = [];
    for (const button of await buttons.all()) {
      const state = await style(button);
      expect(state.height).toBeGreaterThanOrEqual(44);
      if (after) expect(state.radius).toBe('16px');
      observations.push(state);
    }
    const controls = page.locator('.carousel-controls');
    for (const button of await controls.locator('button').all()) {
      const box = (await button.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    const carousel = page.locator('.campus-carousel');
    const active = carousel.locator('.campus-slide[data-active]');
    for (let slide = 0; slide < 3; slide++) {
      await carousel.getByRole('button', { name: new RegExp(`^Show slide ${slide + 1}:`) }).click();
      const media = active.locator('.campus-slide-media');
      const box = (await media.boundingBox())!;
      expect(box.width / box.height).toBeCloseTo(16 / 9, 2);
      await expect(active.locator('img')).toHaveCSS(
        'object-fit',
        slide === 1 ? 'contain' : 'cover',
      );
    }
    await carousel.getByRole('button', { name: /^Show slide 1:/ }).click();
    await page.mouse.move(1, 1);
    await page.evaluate(() => scrollTo(0, 0));
    await settle(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: resolve(evidence, `home-${width}.png`), animations: 'disabled' });
    if (width === 390) {
      await buttons.nth(1).focus();
      await page.keyboard.press('Shift+Tab');
      await expect(buttons.first()).toBeFocused();
      await page.screenshot({
        path: resolve(evidence, 'mobile-390-keyboard-focus.png'),
        animations: 'disabled',
      });
    }
    if ([390, 1440].includes(width)) {
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const result = await page.evaluate(async () =>
        window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
        }),
      );
      await writeFile(resolve(evidence, `axe-${width}.json`), JSON.stringify(result, null, 2));
      expect(result.violations.map((row) => row.id)).toEqual([]);
    }
    expect(errors).toEqual([]);
    await writeFile(
      resolve(evidence, `geometry-${width}.json`),
      JSON.stringify(observations, null, 2),
    );
  });
}

test('navigation, mobile dialog, carousel keyboard and Portal status remain functional', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('.home-photo-actions .button').first().click();
  await expect(page).toHaveURL('/academics');
  await page.goto('/');
  await page.locator('.home-photo-actions .button').nth(1).click();
  await expect(page).toHaveURL('/admissions');
  await expect(
    page.getByRole('link', { name: 'Get admissions guidance', exact: true }),
  ).toBeVisible();
  await page.locator('.desktop-admission').click();
  await expect(page).toHaveURL('/portal');
  await expect(page.getByRole('heading', { name: 'Portal is still in progress.' })).toBeVisible();
  await expect(page.locator('main form, main input')).toHaveCount(0);
  const credit = page.getByRole('link', { name: /Hantalyze/ });
  await expect(credit).toHaveAttribute('href', 'https://hantalyze.com');
  await expect(credit).toHaveAttribute('target', '_blank');
  await expect(credit).toHaveAttribute('rel', /noopener/);
  await page.getByRole('link', { name: 'Return home', exact: true }).click();
  await expect(page).toHaveURL('/');
  const next = page.getByRole('button', { name: 'Next slide', exact: true });
  await next.hover();
  await settle(page);
  if (after) expect((await style(next)).iconTransform).toBe('none');
  await next.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.campus-slide[data-active] .carousel-action')).toHaveAttribute(
    'href',
    '/academics',
  );
  await page.setViewportSize({ width: 390, height: 960 });
  await page.evaluate(() => scrollTo(0, 0));
  const trigger = page.getByRole('button', { name: 'Open menu', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Main navigation', exact: true });
  await expect(dialog).toBeVisible();
  const close = dialog.getByRole('button', { name: 'Close menu', exact: true });
  if (after) expect((await close.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: resolve(evidence, 'mobile-390-menu.png'), animations: 'disabled' });
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

test('public form controls and no-JavaScript navigation retain their existing contract', async ({
  page,
  browser,
}) => {
  await page.goto('/contact');
  const submit = page.locator('main form button[type="submit"]').first();
  await expect(submit).toBeVisible();
  expect(await submit.evaluate((node) => node.classList.contains('button-institutional'))).toBe(
    false,
  );
  expect((await style(submit)).radius).toBe('5px');
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 960 },
  });
  try {
    const nojs = await context.newPage();
    await guard(nojs);
    await nojs.goto('http://127.0.0.1:4600');
    const link = nojs.locator('.home-photo-actions .button').first();
    await expect(link).toHaveAttribute('href', '/academics');
    await link.click();
    await expect(nojs).toHaveURL('http://127.0.0.1:4600/academics');
  } finally {
    await context.close();
  }
});

test('touch pressed feedback and reduced motion preserve readable controls', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 960 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
    deviceScaleFactor: 1,
  });
  try {
    const page = await context.newPage();
    await guard(page);
    await page.goto('http://127.0.0.1:4600');
    await settle(page);
    expect(await page.evaluate(() => matchMedia('(hover: none)').matches)).toBe(true);
    const primary = page.locator('.home-photo-actions .button').first();
    const initial = await style(primary);
    await primary.hover();
    await page.mouse.down();
    await settle(page);
    const pressed = await style(primary);
    if (after) {
      expect(pressed.background).not.toBe(initial.background);
      expect(pressed.transform).toBe('none');
      expect(pressed.iconTransform).toBe('none');
    }
    await page.screenshot({
      path: resolve(evidence, 'mobile-390-pressed-reduced-motion.png'),
      animations: 'disabled',
    });
    await page.mouse.move(1, 1);
    await page.mouse.up();
    await writeFile(
      resolve(evidence, 'touch-reduced-motion.json'),
      JSON.stringify({ initial, pressed }, null, 2),
    );
  } finally {
    await context.close();
  }
});

test('only actual card links receive interactive card feedback', async ({ page }) => {
  test.skip(!after, 'New targeted card treatment is asserted after implementation.');
  await page.goto('/');
  for (const selector of ['.home-programs .academic-card', '.home-gallery .gallery-card']) {
    const card = page.locator(selector).first();
    await card.scrollIntoViewIfNeeded();
    await settle(page);
    await page.mouse.move(1, 1);
    await settle(page);
    const defaultShadow = (await style(card)).shadow;
    await card.hover({ position: { x: 12, y: 12 } });
    await settle(page);
    if (selector.includes('academic-card')) expect((await style(card)).shadow).toBe(defaultShadow);
    else expect((await style(card)).shadow).not.toBe(defaultShadow);
    await card.locator('a').first().hover();
    await settle(page);
    expect((await style(card)).shadow).not.toBe(defaultShadow);
    expect(await card.getAttribute('role')).toBeNull();
    expect(await card.getAttribute('tabindex')).toBeNull();
    await page.mouse.move(1, 1);
    await card.locator('a').first().focus();
    await settle(page);
    expect((await style(card)).shadow).not.toBe(defaultShadow);
  }
});

test('premium Home post-photo actions have visible keyboard focus and comfortable targets', async ({
  page,
}) => {
  await page.goto('/');
  const links = page.locator('.home-photo-actions').getByRole('link');
  await expect(links).toHaveCount(2);
  await links.nth(1).focus();
  await page.keyboard.press('Shift+Tab');
  for (let i = 0; i < 2; i++) {
    const link = links.nth(i);
    await expect(link).toBeFocused();
    expect(await link.evaluate((node) => node.matches(':focus-visible'))).toBe(true);
    const state = await style(link);
    expect(state.width).toBeGreaterThanOrEqual(44);
    expect(state.height).toBeGreaterThanOrEqual(44);
    expect(state.outlineWidth).toBe('3px');
    expect(state.outlineColor).toBe('rgb(23, 107, 157)');
    await page.keyboard.press('Tab');
  }
  await links.first().focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await page.screenshot({ path: resolve(evidence, 'task-rail-keyboard.png') });
});

test('premium Home actions reduced motion retain pressed feedback without movement', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/');
  const link = page.locator('.home-photo-actions a').first();
  await link.scrollIntoViewIfNeeded();
  await page.mouse.move(1, 1);
  const initial = await style(link);
  await link.hover();
  await page.mouse.down();
  const pressed = await style(link);
  expect(pressed.background).not.toBe(initial.background);
  expect(pressed.transform).toBe('none');
  expect(pressed.iconTransform).toBe('none');
  expect(pressed.transition).toBe('0s');
  await page.mouse.move(1, 1);
  await page.mouse.up();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
