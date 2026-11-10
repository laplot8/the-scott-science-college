import { test, expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { randomBytes, createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import mongoose from 'mongoose';
type Identity = { id: string; email: string; password: string; secret?: string; recovery: string };
type Fixtures = {
  a: Identity;
  b: Identity;
  teacher: Identity;
  clerk: Identity;
  principal: Identity;
  limited: Identity;
  staff: Identity;
  files: { own: string; other: string; assigned: string; wrongSubject: string; wrongClass: string };
};
const fixtures = () =>
  JSON.parse(readFileSync('../../.local/erp/e2e-fixtures.json', 'utf8')) as Fixtures;
function code(secret: string) {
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
async function signIn(page: Page, f: Identity, verify = true) {
  await page.goto('/sign-in');
  await page.getByLabel('Synthetic account email', { exact: true }).fill(f.email);
  await page.getByLabel('Password', { exact: true }).fill(f.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/(account|dashboard)$/);
  if (f.secret && verify) {
    await page.getByLabel('Authenticator code', { exact: true }).fill(code(f.secret));
    await page.getByRole('button', { name: 'Verify authenticator', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Saved securely.');
    await page.getByRole('link', { name: 'Workspace', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  }
}
test('Student own account/file access, IDOR denial and browser cookie host isolation', async ({
  page,
  context,
}) => {
  const f = fixtures();
  await signIn(page, f.a);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Synthetic Student');
  expect((await page.request.get(`/api/identity/accounts/${f.a.id}`)).status()).toBe(200);
  expect((await page.request.get(`/api/identity/accounts/${f.b.id}`)).status()).toBe(403);
  expect((await page.request.get(`/api/identity/files/${f.files.own}`)).status()).toBe(200);
  expect((await page.request.get(`/api/identity/files/${f.files.other}`)).status()).toBe(404);
  const cookie = (await context.cookies()).find((c) => c.name.startsWith('__Host-scott-erp'));
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.secure).toBe(true);
  expect(cookie?.sameSite).toBe('Strict');
  expect(
    (await context.cookies('https://127.0.0.1:3000')).some((c) =>
      c.name.startsWith('__Host-scott-erp'),
    ),
  ).toBe(false);
  await page.screenshot({ path: '../../docs/evidence/erp/phase02/student-workspace.png' });
  await page.goto('/accounts');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('You do not have access');
});
test('Teacher can download assigned scope but not unrelated class or subject', async ({ page }) => {
  const f = fixtures();
  await signIn(page, f.teacher);
  expect((await page.request.get(`/api/identity/files/${f.files.assigned}`)).status()).toBe(200);
  for (const id of [f.files.wrongSubject, f.files.wrongClass])
    expect((await page.request.get(`/api/identity/files/${id}`)).status()).toBe(404);
  await page.goto('/accounts');
  await expect(page).toHaveURL(/\/forbidden$/);
});
test('Principal enrolls MFA then creates, disables, enables and changes demo account role', async ({
  page,
}) => {
  const f = fixtures();
  await signIn(page, f.principal);
  await expect(page.getByText('Protected access is locked', { exact: false })).toBeVisible();
  expect((await page.request.get('/api/identity/accounts')).status()).toBe(403);
  await page.getByLabel('Confirm current password').fill(f.principal.password);
  await page.getByRole('button', { name: 'Set up authenticator' }).click();
  const secret = await page.locator('code.secret').innerText();
  await page.getByLabel('Authenticator code', { exact: true }).fill(code(secret));
  await page.getByRole('button', { name: 'Confirm enrollment' }).click();
  await expect(page.getByRole('heading', { name: 'Save your recovery codes now' })).toBeVisible();
  await page.getByRole('button', { name: 'I saved these codes' }).click();
  await page.getByRole('link', { name: 'Manage demo accounts' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Manage synthetic accounts');
  const email = `browser-${randomBytes(6).toString('hex')}@synthetic.test`;
  await page.getByLabel('Display name', { exact: true }).fill('Synthetic Browser Account');
  await page.getByLabel('Synthetic email', { exact: true }).fill(email);
  await page.getByLabel('Initial password', { exact: true }).fill(randomBytes(20).toString('hex'));
  await page.getByLabel('Initial role', { exact: true }).selectOption('Student');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Synthetic account created.');
  const row = page.getByRole('row').filter({ hasText: email });
  await row.getByRole('button', { name: 'Disable', exact: true }).click();
  await expect(row.getByRole('button', { name: 'Enable', exact: true })).toBeVisible();
  await row.getByRole('button', { name: 'Enable', exact: true }).click();
  await expect(row.getByRole('button', { name: 'Disable', exact: true })).toBeVisible();
  await page
    .getByLabel('Account', { exact: true })
    .selectOption({ label: `Synthetic Browser Account · ${email}` });
  await page.getByLabel('Teacher', { exact: true }).check();
  await page.getByRole('button', { name: 'Save roles' }).click();
  await expect(page.getByRole('status')).toContainText('Roles saved');
  await page.screenshot({
    path: '../../docs/evidence/erp/phase02/principal-accounts.png',
    fullPage: true,
  });
});
test('Clerk cannot escalate through direct API or reveal account-management navigation', async ({
  page,
}) => {
  const f = fixtures();
  await signIn(page, f.clerk);
  await expect(page.getByRole('link', { name: 'Manage demo accounts' })).toHaveCount(0);
  const me = (await (await page.request.get('/api/identity/session')).json()).data;
  expect(
    (
      await page.request.post('/api/identity/accounts', {
        headers: { origin: 'https://127.0.0.2:3444', 'x-csrf-token': me.csrf },
        data: {
          email: 'escalation@synthetic.test',
          displayName: 'Synthetic Escalation',
          password: 'Synthetic-test-password-long',
          roles: [{ role: 'Principal' }],
        },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await page.request.patch(`/api/identity/accounts/${f.clerk.id}`, {
        headers: { origin: 'https://127.0.0.2:3444', 'x-csrf-token': me.csrf },
        data: { expectedVersion: 1, roles: [{ role: 'Principal' }] },
      })
    ).status(),
  ).toBe(403);
});
test('Principal label grants no exemption when explicit permission is missing', async ({
  page,
}) => {
  const f = fixtures();
  await signIn(page, f.limited);
  expect((await page.request.get('/api/identity/accounts')).status()).toBe(403);
  await page.goto('/accounts');
  await expect(page).toHaveURL(/\/forbidden$/);
});
test('Staff sees only own account and can sign out', async ({ page }) => {
  const f = fixtures();
  await signIn(page, f.staff);
  expect((await page.request.get(`/api/identity/accounts/${f.staff.id}`)).status()).toBe(200);
  expect((await page.request.get(`/api/identity/accounts/${f.a.id}`)).status()).toBe(403);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in to Scott ERP');
  expect((await page.request.get('/api/identity/session')).status()).toBe(401);
});
test('local-mail reset link, fragment cleanup, password change and replay protection work end to end', async ({
  page,
}) => {
  const f = fixtures();
  await page.goto('/forgot-password');
  await page.getByLabel('Synthetic account email', { exact: true }).fill(f.b.email);
  await page.getByRole('button', { name: 'Request reset link' }).click();
  await expect(page.getByRole('status')).toContainText('queued for the local mail sink');
  let mailId = '';
  await expect
    .poll(
      async () => {
        const inbox = await (
          await page.request.get('http://127.0.0.2:8035/api/v1/messages')
        ).json();
        mailId =
          inbox.messages.find((m: { ID: string; To: { Address: string }[] }) =>
            m.To.some((t) => t.Address === f.b.email),
          )?.ID ?? '';
        return mailId;
      },
      { timeout: 20000 },
    )
    .not.toBe('');
  const message = await (
    await page.request.get(`http://127.0.0.2:8035/api/v1/message/${mailId}`)
  ).json();
  const token = String(message.Text).match(/#token=([a-f0-9]{96})/)?.[1];
  expect(!!token).toBe(true);
  await page.goto(`/reset-password#token=${token}`);
  await expect(page).toHaveURL(/\/reset-password$/);
  const password = randomBytes(20).toString('hex');
  await page.getByLabel('New password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Set new password' }).click();
  await expect(page.getByRole('status')).toContainText('Password reset. Sign in again');
  await signIn(page, { ...f.b, password });
  expect(
    (
      await page.request.post('/api/identity/password/reset', {
        headers: { origin: 'https://127.0.0.2:3444' },
        data: { token, password: randomBytes(20).toString('hex') },
      })
    ).status(),
  ).toBe(400);
});
test('recovery code succeeds once and preserves privileged verification', async ({ page }) => {
  const f = fixtures();
  await signIn(page, f.clerk, false);
  await page.getByLabel('Recovery code', { exact: true }).fill(f.clerk.recovery);
  await page.getByRole('button', { name: 'Use recovery code' }).click();
  await expect(page.getByRole('status')).toContainText('Saved securely');
  const me = (await (await page.request.get('/api/identity/session')).json()).data;
  expect(me.needsMfa).toBe(false);
  expect(
    (
      await page.request.post('/api/identity/mfa/recover', {
        headers: { origin: 'https://127.0.0.2:3444', 'x-csrf-token': me.csrf },
        data: { code: f.clerk.recovery },
      })
    ).status(),
  ).toBe(400);
});
test('idle expiry is denied by API and protected deep link redirects to sign-in', async ({
  page,
}) => {
  const f = fixtures();
  await signIn(page, f.staff);
  if (process.env.ERP_DATABASE_NAME !== 'scott_erp_test_e2e') throw new Error('E2E only');
  const client = await new mongoose.mongo.MongoClient(process.env.ERP_MONGODB_URI!).connect();
  try {
    await client
      .db('scott_erp_test_e2e')
      .collection('sessions')
      .updateMany({ userId: f.staff.id }, { $set: { idleExpiresAt: new Date(0) } });
  } finally {
    await client.close();
  }
  expect((await page.request.get('/api/identity/session')).status()).toBe(401);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/sign-in$/);
});
test('forged website session and cross-origin CSRF cannot authorize a write', async ({
  page,
  context,
}) => {
  await context.addCookies([
    { name: 'scott_editor', value: 'a'.repeat(96), url: 'https://127.0.0.2:3444' },
  ]);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/sign-in$/);
  const f = fixtures();
  await signIn(page, f.a);
  const me = (await (await page.request.get('/api/identity/session')).json()).data;
  expect(
    (
      await page.request.post('/api/identity/logout', {
        headers: { origin: 'https://evil.test', 'x-csrf-token': me.csrf },
        data: {},
      })
    ).status(),
  ).toBe(403);
  expect((await page.request.get('/api/identity/session')).status()).toBe(200);
});
test('password management rotates the browser session and accepts the new credential', async ({
  page,
}) => {
  const f = fixtures();
  await signIn(page, f.a);
  await page.getByRole('link', { name: 'Account & security', exact: true }).click();
  const password = randomBytes(20).toString('hex');
  await page.getByLabel('Current password', { exact: true }).fill(f.a.password);
  await page.getByLabel('New password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Change password', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Saved securely');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signIn(page, { ...f.a, password });
  await expect(page).toHaveURL(/\/dashboard$/);
});
test('sign-in is responsive, keyboard accessible, labelled and displays real errors', async ({
  page,
}) => {
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/sign-in');
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled();
    const backToWebsite = page.getByRole('link', { name: 'Back to Website', exact: true });
    await expect(backToWebsite).toBeVisible();
    await expect(backToWebsite).toHaveAttribute('href', /^https?:\/\/[^?]+$/);
    const box = await backToWebsite.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `../../docs/evidence/erp/phase02/sign-in-${width}.png`,
      fullPage: true,
    });
  }
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  const require = createRequire(import.meta.url);
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const violations = await page.evaluate(async () => {
    const axe = (
      window as unknown as {
        axe: {
          run: (context: Document, options: unknown) => Promise<{ violations: { id: string }[] }>;
        };
      }
    ).axe;
    return (
      await axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
      })
    ).violations.map((v) => v.id);
  });
  expect(violations).toEqual([]);
  await page.getByLabel('Synthetic account email', { exact: true }).fill('missing@synthetic.test');
  await page.getByLabel('Password', { exact: true }).fill('invalid-synthetic-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.locator('form [role="alert"]')).toContainText('Unable to sign in');
  await page.screenshot({ path: '../../docs/evidence/erp/phase02/sign-in-error.png' });
});
