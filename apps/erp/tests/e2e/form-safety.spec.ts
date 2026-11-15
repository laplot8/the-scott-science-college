import { test, expect } from '@playwright/test';
test('hydration loads client assets and enables the secure sign-in form', async ({ page }) => {
  const errors: string[] = [],
    assets: { path: string; status: number }[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('requestfailed', (request) =>
    assets.push({ path: new URL(request.url()).pathname, status: 0 }),
  );
  page.on('response', (response) => {
    if (response.url().includes('/_next/'))
      assets.push({ path: new URL(response.url()).pathname, status: response.status() });
  });
  await page.goto('/sign-in');
  try {
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled({
      timeout: 15000,
    });
  } catch (error) {
    console.info(
      JSON.stringify({
        clientErrors: errors.slice(0, 3),
        failedAssets: assets.filter((a) => a.status >= 400 || a.status === 0).slice(0, 5),
        assetResponses: assets.length,
        bootstrap: await page.evaluate(() => ({
          next: !!(window as unknown as { next?: unknown }).next,
          reactAttached: Object.keys(document.querySelector('form') ?? {}).some((k) =>
            k.startsWith('__react'),
          ),
        })),
      }),
    );
    throw error;
  }
  expect(errors).toEqual([]);
  await expect(page.locator('form')).toHaveAttribute('method', 'post');
  await expect(page.locator('form')).toHaveAttribute('action', '/api/identity/form-unavailable');
});
test('no JavaScript cannot submit credentials or place them in a query string', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false, ignoreHTTPSErrors: true });
  const page = await context.newPage();
  await page.goto('https://127.0.0.2:3444/sign-in');
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeDisabled();
  expect(await page.locator('noscript').textContent()).toContain('Enable JavaScript');
  await expect(page.locator('form')).toHaveAttribute('method', 'post');
  expect(new URL(page.url()).search).toBe('');
  await context.close();
});
