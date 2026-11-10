import { test, expect, type BrowserContext } from '@playwright/test';

async function readOnly(context: BrowserContext) {
  await context.route('**/*', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    return ['GET', 'HEAD'].includes(request.method()) &&
      ['http://127.0.0.1:4640', 'https://127.0.0.2:3444'].includes(url.origin) &&
      !/\/api\/.*(track|submission|inquir|follow-up)/i.test(url.pathname)
      ? route.continue()
      : route.abort();
  });
}
test.beforeEach(async ({ context }) => {
  await readOnly(context);
});
test('desktop and mobile Portal links return through the independent ERP sign-in route', async ({
  page,
}) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    await page.goto('/');
    if (width === 390) {
      await page.getByRole('button', { name: 'Open menu', exact: true }).click();
      await page
        .getByRole('dialog', { name: 'Main navigation', exact: true })
        .getByRole('link', { name: 'Portal', exact: true })
        .click();
    } else await page.locator('.desktop-admission').click();
    await expect(page).toHaveURL('https://127.0.0.2:3444/sign-in');
    await expect(page.getByRole('heading', { name: 'Sign in to Scott ERP' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.getByRole('link', { name: 'Back to Website', exact: true }).click();
    await expect(page).toHaveURL('http://127.0.0.1:4640/');
  }
});
test('Portal ignores untrusted query destinations and preserves anonymous ERP protection', async ({
  page,
}) => {
  await page.goto('/portal?next=https://example.invalid&role=Principal');
  await expect(page).toHaveURL('https://127.0.0.2:3444/sign-in');
  await page.goto('https://127.0.0.2:3444/dashboard');
  await expect(page).toHaveURL(/https:\/\/127\.0\.0\.2:3444\/sign-in/);
});
test('Portal works without JavaScript and retains narrow ERP reflow', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, ignoreHTTPSErrors: true });
  try {
    await readOnly(context);
    const page = await context.newPage();
    for (const width of [320, 640]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('http://127.0.0.1:4640/portal');
      await expect(page).toHaveURL('https://127.0.0.2:3444/sign-in');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    }
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  } finally {
    await context.close();
  }
});
