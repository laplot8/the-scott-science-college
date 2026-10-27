import { test, expect } from '@playwright/test';

// The future isolated fixture must keep every real person unverified/private.
test('ordinary Faculty API and both people pages withhold the unapproved roster', async ({
  page,
}) => {
  const response = await page.request.get('/api/faculty?limit=24');
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.data.total).toBe(0);
  expect(body.data.items).toEqual([]);
  expect(JSON.stringify(body)).not.toMatch(/verifiedUntil|approvedBy|sourceReferences/);
  for (const path of ['/about', '/faculty']) {
    await page.goto(path);
    await expect(page.locator('.people-profile')).toHaveCount(0);
    await expect(
      page.getByRole('heading', { name: /profiles.*(confirmation|confirmed)/i }),
    ).toBeVisible();
    expect(await page.locator('body').textContent()).not.toContain('SOURCE_PEOPLE');
  }
});
