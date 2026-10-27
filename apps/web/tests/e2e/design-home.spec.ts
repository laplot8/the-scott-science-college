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
test.beforeAll(async () => {
  await mkdir(output, { recursive: true });
});
test('public destinations resolve, share the shell, and fit desktop/mobile widths', async ({
  page,
  request,
}) => {
  test.setTimeout(120000);
  for (const width of [360, 390, 768, 1024, 1440]) {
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
      await expect(page.locator('.site-footer')).toHaveCount(1);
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
  for (const href of hrefs) expect((await request.get(href)).status(), href).toBe(200);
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
  await page.locator('.hero').getByRole('link', { name: 'Admissions', exact: true }).click();
  await expect(page).toHaveURL(/\/admissions$/);
  await expect(page.locator('#intake-title')).toHaveText(
    'Contact admissions to confirm current intake',
  );
  const actions = page.getByRole('group', { name: 'Admissions actions' });
  await expect(
    actions.getByRole('link', { name: 'Get admissions guidance', exact: true }),
  ).toHaveAttribute('href', '/contact?category=admissions#inquiry');
  await expect(actions.getByRole('link', { name: 'Apply Online', exact: true })).toHaveCount(0);
  await expect(
    actions.getByRole('link', { name: 'Follow up on an application', exact: true }),
  ).toHaveAttribute('href', '/admissions/track');
  const availability = actions.getByRole('link', {
    name: 'Check application availability',
    exact: true,
  });
  await expect(availability).toHaveAttribute('href', '/admissions/apply');
  await availability.click();
  await expect(page).toHaveURL(/\/admissions\/apply$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Your application starts with clarity.',
  );
  await expect(page.getByRole('main')).toContainText(
    'Online applications are not available on this website.',
  );
  await expect(page.getByRole('main').locator('form')).toHaveCount(0);
  const html = await (await request.get('/')).text();
  expect(html).toContain('Your next chapter.');
  expect(html).not.toContain('No news published yet.');
  await page.goto('/');
  await expect(page.locator('.home-news')).toHaveCount(0);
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
  const summary = page.locator('.nav-dropdown summary');
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.dropdown-panel')).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  await expect(page.locator('.dropdown-panel')).not.toBeVisible();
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
  await expect(page.getByRole('alertdialog')).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Open confirmation', exact: true })).toBeFocused();
  const overview = page.getByRole('tab', { name: 'Overview', exact: true });
  await overview.focus();
  await expect(overview).toBeFocused();
  await overview.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Details' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel')).toContainText('Details panel');
  await page.locator('.tooltip-wrap').focus();
  await expect(page.getByRole('tooltip')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip')).not.toBeVisible();
  await page.getByRole('button', { name: 'primary', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'primary action' })).toBeVisible();
  await page.getByLabel('Dismiss notification').click();
  await page.getByRole('button', { name: 'Dismiss announcement' }).click();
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
