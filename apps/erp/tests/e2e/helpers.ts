import { expect, type Page } from '@playwright/test';
export type DemoLogin = { id: string; email: string; password: string };

export async function signInDemo(page: Page, user: DemoLogin) {
  await page.goto('/sign-in');
  await page.getByLabel('Synthetic account email', { exact: true }).fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

export async function openWorkspacePage(page: Page, path: string) {
  const navigation = page.getByRole('navigation', { name: 'ERP account navigation', exact: true });
  const target = `a[href="${path}"]`;
  const link = navigation.locator(target);
  await expect(link).toBeAttached();
  const group = navigation.locator('details:not([open])').filter({ has: page.locator(target) });
  if (await group.count()) await group.locator(':scope > summary').click();
  await link.click();
}

export async function csrfFor(page: Page) {
  return (await (await page.request.get('/api/identity/session')).json()).data.csrf as string;
}
export async function confirmReview(page: Page, action: string) {
  const dialog = page.getByRole('dialog', { name: `Review ${action}`, exact: true });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: `Confirm ${action}`, exact: true }).click();
  await expect(dialog).not.toBeVisible();
}
