import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url),
  output = resolve(
    `${process.env.SCOTT_ENGINEERING_EVIDENCE_DIR ?? '../../docs/evidence/engineering-02'}/public`,
  );
test.beforeAll(async () => {
  await mkdir(output, { recursive: true });
});

test('enlarged-text mobile navigation follows its rendered breakpoint during resize', async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 960 });
  await page.goto('/');
  await expect(page.locator('.site-header')).toHaveAttribute('data-enhanced');
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  const toggle = page.getByRole('button', { name: 'Open menu', exact: true });
  await toggle.click();
  const drawer = page.getByRole('dialog', { name: 'Main navigation' });
  await expect(drawer).toBeVisible();
  await page.setViewportSize({ width: 1100, height: 960 });
  await expect(page.locator('.menu-trigger')).toBeVisible();
  await expect(drawer).toBeVisible();
  await page.screenshot({
    path: `${output}/${test.info().project.name}-enlarged-menu-1100.png`,
    fullPage: true,
  });
  await page.keyboard.press('Escape');
  await expect(drawer).not.toBeVisible();
  await expect(toggle).toBeFocused();
  await toggle.click();
  await page.evaluate(() => document.documentElement.style.removeProperty('font-size'));
  await page.setViewportSize({ width: 1440, height: 960 });
  await expect(toggle).not.toBeVisible();
  await expect(drawer).not.toBeVisible();
});

test('transactional pages disclose no-JS requirements and cannot submit entries into a URL', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const path of ['/contact', '/report-a-problem', '/studio']) {
    await page.goto(`http://localhost:4300${path}`);
    const form = page.locator('main form').first();
    await expect(form).toHaveAttribute('method', 'post');
    await expect(form.getByRole('button').last()).toBeDisabled();
    await expect(page.getByText(/Enable JavaScript/)).toBeVisible();
  }
  await page.goto('http://localhost:4300/news');
  await page.getByRole('searchbox').fill('synthetic');
  await page.getByRole('button', { name: 'Find news', exact: true }).click();
  await expect(page).toHaveURL(/q=synthetic/);
  await context.close();
});

test('disclosure keyboard order, native selectors and browser history remain usable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/');
  await expect(page.locator('.site-header')).toHaveAttribute('data-enhanced');
  const dropdown = page.locator('.nav-dropdown').first();
  const summary = dropdown.locator('summary');
  await summary.focus();
  await expect(summary).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(dropdown.locator('.dropdown-panel a').first()).toBeFocused();
  await page.keyboard.press('End');
  await expect(dropdown.locator('.dropdown-panel a').last()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(dropdown.locator('.dropdown-panel a').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(summary).toBeFocused();
  await page.goto('/news?q=unmatched');
  await expect(page.getByRole('searchbox')).toHaveValue('unmatched');
  const clear = page
    .getByRole('main')
    .getByRole('link', { name: 'Clear filters', exact: true })
    .and(page.locator('.clear-program-filters'));
  await expect(clear).toHaveCount(1);
  await expect(clear).toHaveAttribute('href', '/news');
  await clear.click();
  await expect(page).toHaveURL(/\/news$/);
  await expect(page.getByRole('searchbox')).toHaveValue('');
  await page.goBack();
  await expect(page.getByRole('searchbox')).toHaveValue('unmatched');
  await page.reload();
  await expect(page.getByRole('searchbox')).toHaveValue('unmatched');
  await expect(page.locator('select')).toHaveCount(1);
});

test('contact failure recovery keeps input and payload-bound retry key across real browser failures', async ({
  page,
}) => {
  await page.goto('/contact');
  await page.getByRole('button', { name: 'Send inquiry' }).click();
  await expect(page.locator('.validation-summary')).toBeVisible();
  await page.screenshot({
    path: `${output}/${test.info().project.name}-contact-validation.png`,
    fullPage: true,
    caret: 'initial',
  });
  await page.locator('.validation-summary a').first().click();
  await expect(page.getByLabel('Name', { exact: true })).toBeFocused();
  await page.getByLabel('Name', { exact: true }).fill('Synthetic network review');
  await page.getByLabel('Email address').fill('network-review@example.test');
  await page
    .getByLabel('Message', { exact: true })
    .fill('Synthetic failure recovery review, no real submission.');
  await page.getByRole('checkbox').check();
  const keys: string[] = [];
  let mode: 'network' | 'html' | 'rate' = 'network';
  await page.route('**/api/contact', async (route) => {
    keys.push(route.request().headers()['idempotency-key']);
    if (mode === 'network') return route.abort('failed');
    if (mode === 'html')
      return route.fulfill({
        status: 503,
        contentType: 'text/html',
        body: '<h1>PRIVATE database-secret</h1>',
      });
    return route.fulfill({
      status: 429,
      contentType: 'application/json',
      body: JSON.stringify({
        success: false,
        error: { code: 'RATE_LIMITED', message: 'Please wait before trying again.' },
        requestId: '12345678-1234-1234-1234-123456789abc',
      }),
    });
  });
  await page.getByRole('button', { name: 'Send inquiry' }).click();
  await expect(page.locator('form [role="alert"]').last()).toContainText('Your message remains');
  mode = 'html';
  await page.getByRole('button', { name: 'Retry inquiry' }).click();
  await expect(page.locator('form [role="alert"]').last()).toBeVisible();
  expect(keys[1]).toBe(keys[0]);
  await expect(page.locator('main')).not.toContainText('database-secret');
  mode = 'rate';
  await page.getByRole('button', { name: 'Retry inquiry' }).click();
  await expect(page.locator('form [role="alert"]').last()).toContainText('Please wait');
  expect(keys[2]).toBe(keys[0]);
  await page
    .getByLabel('Message', { exact: true })
    .fill('Changed synthetic failure recovery request.');
  await page.getByRole('button', { name: 'Retry inquiry' }).click();
  await expect.poll(() => keys.length).toBe(4);
  expect(keys[3]).not.toBe(keys[0]);
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Synthetic network review');
});

test('toast deduplication, hover/focus pause and dismissal are keyboard accessible', async ({
  page,
}) => {
  await page.goto('/design-system');
  const notify = page.getByRole('button', { name: 'primary', exact: true });
  await notify.click();
  await notify.click();
  const item = page.getByRole('status').filter({ hasText: 'primary action completed' });
  await expect(item).toHaveCount(1);
  await item.hover();
  await page.clock.install();
  await page.clock.fastForward(10000);
  await expect(item).toBeVisible();
  await item.getByRole('button', { name: 'Dismiss notification' }).focus();
  await page.mouse.move(0, 0);
  await page.clock.fastForward(10000);
  await expect(item).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(item).toHaveCount(0);
});

test('recoverable errors and offline state keep safe branded navigation', async ({
  page,
  context,
}) => {
  await page.goto('/design-system');
  await page.getByRole('button', { name: 'Test error view' }).click();
  await expect(page.getByRole('heading', { name: 'Let’s try that again.' })).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Component review', exact: true })).toBeVisible();
  await context.setOffline(true);
  await expect(page.locator('.offline')).toBeVisible();
  await page.screenshot({ path: `${output}/${test.info().project.name}-offline.png` });
  await context.setOffline(false);
  await expect(page.locator('.offline')).toHaveCount(0);
});

test('representative pages reflow at text enlargement and retain accessible controls', async ({
  page,
}, info) => {
  for (const path of ['/contact', '/faq', '/academics', '/studio']) {
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.locator('.site-header')).toHaveAttribute('data-enhanced');
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 960 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        `${path}:${width}`,
      ).toBe(true);
    }
    await page.setViewportSize({ width: 390, height: 960 });
    const result = await page.evaluate(() =>
      window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
      }),
    );
    expect(result.violations).toEqual([]);
    await page.screenshot({
      path: `${output}/${info.project.name}-${path.slice(1)}-text200.png`,
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 320, height: 960 });
  await page.goto('/contact');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
});
