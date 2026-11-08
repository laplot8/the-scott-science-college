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
// Real TOTP counters are single-use. Never freeze auth time or relax server replay checks.
const lastMfaStep = new Map<string, number>();
export async function signInDemo(page: Page, user: DemoLogin) {
  await page.goto('/sign-in');
  await page.getByLabel('Synthetic account email', { exact: true }).fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/(account|dashboard)$/);
  if (user.secret) {
    const last = lastMfaStep.get(user.email);
    if (last !== undefined && Math.floor(Date.now() / 30000) <= last)
      await expect
        .poll(() => Math.floor(Date.now() / 30000), { timeout: 31000 })
        .toBeGreaterThan(last);
    // Give the normal UI request at least five real seconds before the counter changes.
    const current = Math.floor(Date.now() / 30000);
    if (Date.now() % 30000 > 25000)
      await expect
        .poll(() => Math.floor(Date.now() / 30000), { timeout: 6000 })
        .toBeGreaterThan(current);
    const step = Math.floor(Date.now() / 30000);
    await page.getByLabel('Authenticator code', { exact: true }).fill(mfaCode(user.secret));
    const [verified] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.request().method() === 'POST' &&
          new URL(r.url()).pathname === '/api/identity/mfa/verify',
      ),
      page.getByRole('button', { name: 'Verify authenticator', exact: true }).click(),
    ]);
    if (verified.status() === 200) lastMfaStep.set(user.email, step);
    const result = await verified.json();
    const known = [
      'MFA_INVALID',
      'MFA_REPLAY',
      'MFA_REQUIRED',
      'RATE_LIMITED',
      'CSRF_DENIED',
      'UNAUTHORIZED',
    ];
    const code = result.error?.code
      ? known.includes(result.error.code)
        ? result.error.code
        : 'UNEXPECTED_MFA_FAILURE'
      : null;
    expect({ status: verified.status(), code }).toEqual({ status: 200, code: null });
    await expect(page.getByText(/Authenticator verified\. You can return/)).toBeVisible();
    await page.getByRole('link', { name: 'Continue to Dashboard', exact: true }).click();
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
