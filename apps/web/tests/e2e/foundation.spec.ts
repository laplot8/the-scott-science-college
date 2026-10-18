import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { mkdir } from 'node:fs/promises';
test('responsive public foundation has no horizontal overflow', async ({ page }) => {
  test.setTimeout(120000);
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/', '/contact', '/studio']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    }
  }
});
test('the inquiry form saves a real local inquiry and reports delivery', async ({ page }) => {
  const output = resolve(
    process.env.SCOTT_SHARED_EVIDENCE_DIR ?? '../../docs/evidence/phase-24/shared',
  );
  await mkdir(output, { recursive: true });
  await page.goto('/contact');
  await page.getByLabel('Name', { exact: true }).fill('Development browser fixture');
  await page.getByLabel('Email address').fill(`browser-${randomUUID()}@example.test`);
  await page.getByLabel('Message', { exact: true }).fill('Synthetic local browser verification.');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Send inquiry' }).click();
  await expect(page.locator('form').getByRole('status')).toContainText('Saved. Reference:', {
    timeout: 20000,
  });
  await expect(page.locator('form').getByRole('status')).toContainText(
    'local email notification was sent',
  );
  await page.screenshot({ path: resolve(output, 'local-contact.png'), fullPage: true });
});
test('editorial APIs reject anonymous access and invalid mutations safely', async ({ request }) => {
  expect((await request.get('/api/health')).status()).toBe(200);
  expect((await request.get('/api/editor/content')).status()).toBe(401);
  const forbidden = await request.post('/api/contact', {
    data: { name: 'Synthetic fixture' },
    headers: { Origin: 'https://external.test' },
  });
  expect(forbidden.status()).toBe(403);
  expect((await request.post('/api/uploads', { data: 'unsupported' })).status()).toBe(415);
});
