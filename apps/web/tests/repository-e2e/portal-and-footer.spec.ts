import { test, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const evidence = resolve(
  process.env.SCOTT_REPOSITORY_EVIDENCE_ROOT ?? '../../docs/evidence/repository-04',
);
test('Portal status and footer credit remain accessible at five widths', async ({ page }, info) => {
  await mkdir(evidence, { recursive: true });
  const response = await page.goto('/portal');
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/Portal — In progress/);
  await expect(page.locator('main h1')).toHaveText('Portal is still in progress.');
  await expect(page.locator('main form, main input[type="password"]')).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/);
  const credit = page.getByRole('link', { name: 'Hantalyze (opens in a new tab)' });
  await expect(credit).toHaveAttribute('href', 'https://hantalyze.com');
  await expect(credit).toHaveAttribute('target', '_blank');
  await expect(credit).toHaveAttribute('rel', 'noopener noreferrer');
  expect(
    await credit.evaluate(
      (link) =>
        parseFloat(getComputedStyle(link).fontSize) <=
        parseFloat(getComputedStyle(link.parentElement!).fontSize),
    ),
  ).toBe(true);
  await expect(page.locator('.site-header').getByText('Hantalyze')).toHaveCount(0);
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await credit.scrollIntoViewIfNeeded();
    await expect(credit).toBeVisible();
    await page.screenshot({
      path: resolve(evidence, `${info.project.name}-footer-${width}.png`),
    });
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({
      path: resolve(evidence, `${info.project.name}-portal-${width}.png`),
      fullPage: true,
    });
    if ([390, 1440].includes(width)) {
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const result = await page.evaluate(async () =>
        window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
        }),
      );
      expect(result.violations.map((violation) => violation.id)).toEqual([]);
    }
  }
});

test('Admissions guidance and real availability routes work without active online intake', async ({
  page,
}, info) => {
  await mkdir(evidence, { recursive: true });
  await page.goto('/admissions');
  const actions = page.getByRole('group', { name: 'Admissions actions' });
  const guidance = actions.getByRole('link', { name: 'Get admissions guidance', exact: true });
  await expect(actions.getByRole('link').first()).toHaveText('Get admissions guidance');
  await expect(guidance).toHaveAttribute('href', '/contact?category=admissions#inquiry');
  await expect(actions.getByRole('link', { name: 'Apply Online', exact: true })).toHaveCount(0);
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: resolve(evidence, `${info.project.name}-admissions-${width}.png`),
      fullPage: true,
    });
  }
  await guidance.click();
  await expect(page).toHaveURL(/\/contact\?category=admissions#inquiry$/);
  await expect(page.getByLabel('Inquiry category')).toHaveValue('admissions');
  await page.goto('/admissions');
  await actions.getByRole('link', { name: 'Check application availability', exact: true }).click();
  await expect(page).toHaveURL('/admissions/apply');
  await expect(
    page.getByText('Online applications are not available on this website.', { exact: true }),
  ).toBeVisible();
  await expect(page.locator('main form')).toHaveCount(0);
  await page.goto('/admissions');
  await actions.getByRole('link', { name: 'Follow up on an application', exact: true }).click();
  await expect(page).toHaveURL('/admissions/track');
  await expect(page.getByLabel('Application reference', { exact: true })).toBeEnabled();
  await expect(page.getByLabel('Application email', { exact: true })).toBeVisible();
  await expect(page.locator('.tracking-current')).toHaveCount(0);
});

test('Portal links, mobile dialog and native fallback preserve real navigation', async ({
  page,
  browser,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/');
  await page.locator('a.desktop-admission').click();
  await expect(page).toHaveURL('/portal');
  await page.getByRole('link', { name: 'Return home', exact: true }).click();
  await expect(page).toHaveURL('/');
  await page.setViewportSize({ width: 390, height: 960 });
  const trigger = page.getByRole('button', { name: 'Open menu', exact: true });
  await trigger.click();
  await expect(page.getByRole('dialog', { name: 'Main navigation' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.getByRole('dialog').getByRole('link', { name: 'Portal', exact: true }).click();
  await expect(page).toHaveURL('/portal');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await page.getByRole('link', { name: 'Contact Scott', exact: true }).click();
  await expect(page).toHaveURL('/contact');
  const native = await browser.newContext({
    javaScriptEnabled: false,
    baseURL,
    viewport: { width: 390, height: 960 },
  });
  try {
    const tab = await native.newPage();
    await tab.goto('/');
    await tab.locator('.nojs-navigation summary').click();
    await tab
      .getByRole('navigation', { name: 'College navigation without JavaScript' })
      .getByRole('link', { name: 'Portal', exact: true })
      .click();
    await expect(tab).toHaveURL('/portal');
    await expect(tab.locator('main h1')).toHaveText('Portal is still in progress.');
    await tab.getByRole('link', { name: 'Return home', exact: true }).click();
    await expect(tab).toHaveURL('/');
  } finally {
    await native.close();
  }
});
