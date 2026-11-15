import { expect, type Page } from '@playwright/test';
import { createHmac } from 'node:crypto';
export type DemoLogin = {
  id: string;
  email: string;
  password: string;
  secret?: string;
  recovery?: string;
};

export function mfaCode(secret: string, step = Math.floor(Date.now() / 30000)): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let n = 0,
    bits = 0;
  const out: number[] = [];
  for (const c of secret.toUpperCase()) {
    const val = alphabet.indexOf(c);
    if (val === -1) continue;
    n = (n << 5) | val;
    bits += 5;
    if (bits >= 8) {
      out.push((n >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', Buffer.from(out)).update(counter).digest();
  return String((h.readUInt32BE(h[h.length - 1] & 15) & 0x7fffffff) % 1000000).padStart(6, '0');
}

export async function signInDemo(page: Page, user: DemoLogin, verify = true) {
  await page.goto('/sign-in');
  await page.getByLabel(/Account email/i).fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/(account|dashboard)$/, { timeout: 20000 });
  if (user.secret && verify) {
    await page.getByLabel('Authenticator code', { exact: true }).fill(mfaCode(user.secret));
    await page.getByRole('button', { name: 'Verify authenticator', exact: true }).click();
    await expect(
      page.getByRole('status').filter({ hasText: /Authenticator verified|Saved securely/ }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Continue to Dashboard', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/, { timeout: 20000 });
  }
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
