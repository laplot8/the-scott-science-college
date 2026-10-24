import { expect, type Page } from '@playwright/test';
import { createHmac } from 'node:crypto';
export type DemoLogin = { id: string; email: string; password: string; secret?: string };
export function mfaCode(secret: string) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let n = 0,
    bits = 0;
  const out: number[] = [];
  for (const c of secret) {
    n = (n << 5) | alphabet.indexOf(c);
    bits += 5;
    if (bits >= 8) {
      out.push((n >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = createHmac('sha1', Buffer.from(out)).update(counter).digest();
  return String((h.readUInt32BE(h[h.length - 1] & 15) & 0x7fffffff) % 1000000).padStart(6, '0');
}
export async function signInDemo(page: Page, user: DemoLogin) {
  await page.goto('/sign-in');
  await page.getByLabel('Synthetic account email', { exact: true }).fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/(account|dashboard)$/);
  if (user.secret) {
    await page.getByLabel('Authenticator code', { exact: true }).fill(mfaCode(user.secret));
    await page.getByRole('button', { name: 'Verify authenticator', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Saved securely.');
    await page.getByRole('link', { name: 'Workspace', exact: true }).click();
  }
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
