import { afterAll, beforeAll, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import { GET, POST, PATCH } from '@/app/api/identity/[...segments]/route';
import { cookieName } from '@/server/identity/cookies';
import { csrf } from '@/server/identity/auth';
import { connection, database } from '@/server/db';
import {
  guardTestDatabase,
  makeIdentity,
  protectedFile,
  scopeFor,
  signedIdentity,
} from '../fixtures';
type Signed = Awaited<ReturnType<typeof signedIdentity>>;
async function call(
  path: string,
  method = 'GET',
  input?: unknown,
  signed?: Signed,
  headers: Record<string, string> = {},
) {
  const request = new NextRequest(`https://127.0.0.2:3443/api/identity/${path}`, {
    method,
    headers: {
      ...(input !== undefined
        ? { 'content-type': 'application/json', origin: 'https://127.0.0.2:3443' }
        : {}),
      ...(signed
        ? { cookie: `${cookieName()}=${signed.token}`, 'x-csrf-token': csrf(signed.context) }
        : {}),
      ...headers,
    },
    ...(input !== undefined ? { body: JSON.stringify(input) } : {}),
  });
  return (method === 'GET' ? GET : method === 'PATCH' ? PATCH : POST)(request, {
    params: Promise.resolve({ segments: path.split('/') }),
  });
}
beforeAll(async () => {
  await guardTestDatabase();
  await (await database()).collection('rateLimits').deleteMany({});
});
afterAll(async () => {
  await (await connection()).close();
});
it('native form fallback fails safely without echoing credential fields', async () => {
  const request = new NextRequest('https://127.0.0.2:3443/api/identity/form-unavailable', {
    method: 'POST',
    headers: {
      origin: 'https://127.0.0.2:3443',
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: 'password=synthetic-form-only',
  });
  const response = await POST(request, {
    params: Promise.resolve({ segments: ['form-unavailable'] }),
  });
  expect(response.status).toBe(415);
  expect(await response.text()).not.toContain('synthetic-form-only');
});
it('actual API issues independent secure HttpOnly host cookie and excludes secret fields', async () => {
  const f = await makeIdentity('Student'),
    response = await call('login', 'POST', { email: f.email, password: f.password });
  expect(response.status).toBe(200);
  const cookie = response.headers.get('set-cookie')!;
  expect(cookie).toContain('__Host-scott-erp-scott-erp-test-identity');
  expect(cookie).toContain('HttpOnly');
  expect(cookie).toContain('Secure');
  expect(cookie.toLowerCase()).toContain('samesite=strict');
  expect(cookie).not.toContain('Domain=');
  const body = await response.json();
  expect(body.data).not.toHaveProperty('passwordHash');
  expect(body.data).not.toHaveProperty('token');
  expect(body.data).not.toHaveProperty('mfaEncrypted');
});
it('website cookies, forged role and crafted login fields grant no ERP identity', async () => {
  expect(
    (
      await call('session', 'GET', undefined, undefined, {
        cookie: `scott_editor=${'a'.repeat(96)}`,
      })
    ).status,
  ).toBe(401);
  const f = await makeIdentity('Student');
  expect(
    (await call('login', 'POST', { email: f.email, password: f.password, role: 'Principal' }))
      .status,
  ).toBe(400);
  expect(
    (await call('session', 'GET', undefined, undefined, { 'x-role': 'Principal' })).status,
  ).toBe(401);
});
it('direct ID tampering and malformed IDs are denied through API', async () => {
  const one = await signedIdentity('Student'),
    two = await makeIdentity('Student');
  expect((await call(`accounts/${one.id}`, 'GET', undefined, one)).status).toBe(200);
  expect((await call(`accounts/${two.id}`, 'GET', undefined, one)).status).toBe(403);
  expect((await call('accounts/not-an-id', 'GET', undefined, one)).status).toBe(400);
  expect((await call('accounts', 'GET', undefined, one)).status).toBe(403);
});
it('cross-origin mutations and missing CSRF fail before state changes', async () => {
  const p = await signedIdentity('Principal'),
    input = { expectedVersion: 1, enabled: false };
  expect(
    (await call(`accounts/${randomUUID()}`, 'PATCH', input, p, { origin: 'https://evil.test' }))
      .status,
  ).toBe(403);
  expect((await call('logout', 'POST', {}, p, { 'x-csrf-token': '' })).status).toBe(403);
  expect((await call('session', 'GET', undefined, p)).status).toBe(200);
});
it('password-only sign-in does not grant a limited Principal role management', async () => {
  const f = await makeIdentity('Principal', { actions: ['profile.read'] });
  const response = await call('login', 'POST', { email: f.email, password: f.password });
  const body = await response.json();
  expect(response.status).toBe(200);
  expect(body.data.roles).toEqual(['Principal']);
  expect(body.data.actions).not.toContain('identity.manage');
  const token = response.headers.get('set-cookie')!.split(';')[0].split('=')[1];
  const req = new NextRequest('https://127.0.0.2:3443/api/identity/accounts', {
    headers: { cookie: `${cookieName()}=${token}` },
  });
  expect((await GET(req, { params: Promise.resolve({ segments: ['accounts'] }) })).status).toBe(
    403,
  );
});
it('Teacher file/report access enforces section and subject at download boundary', async () => {
  const t = await signedIdentity('Teacher');
  await scopeFor(t.id);
  const allowed = await protectedFile(randomUUID(), {
      sectionId: 'section-a',
      subjectId: 'subject-a',
      kind: 'report',
    }),
    denied = await protectedFile(randomUUID(), { sectionId: 'section-a', subjectId: 'subject-b' });
  expect((await call(`files/${allowed._id}`, 'GET', undefined, t)).status).toBe(200);
  expect((await call(`files/${denied._id}`, 'GET', undefined, t)).status).toBe(404);
  expect((await call('files/../../secrets', 'GET', undefined, t)).status).toBe(404);
});
it('Clerk cannot create Principal accounts or change own role through a direct request', async () => {
  const clerk = await signedIdentity('Clerk'),
    input = {
      email: `attack-${randomUUID()}@synthetic.test`,
      displayName: 'Synthetic Escalation',
      password: 'Synthetic-test-password-long',
      roles: [{ role: 'Principal' }],
    };
  expect((await call('accounts', 'POST', input, clerk)).status).toBe(403);
  expect(
    (
      await call(
        `accounts/${clerk.id}`,
        'PATCH',
        { expectedVersion: 1, roles: [{ role: 'Principal' }] },
        clerk,
      )
    ).status,
  ).toBe(403);
});
it('role updates through API revoke old cookies and reject stale version/replay', async () => {
  const p = await signedIdentity('Principal'),
    target = await signedIdentity('Student');
  expect(
    (
      await call(
        `accounts/${target.id}`,
        'PATCH',
        { expectedVersion: 1, roles: [{ role: 'Teacher' }] },
        p,
      )
    ).status,
  ).toBe(200);
  expect((await call('session', 'GET', undefined, target)).status).toBe(401);
  expect(
    (await call(`accounts/${target.id}`, 'PATCH', { expectedVersion: 1, enabled: false }, p))
      .status,
  ).toBe(409);
});
it('request reset gives the same public outcome for missing and known accounts', async () => {
  const f = await makeIdentity('Student');
  for (const email of [f.email, `missing-${randomUUID()}@synthetic.test`]) {
    const r = await call('password/request-reset', 'POST', { email });
    expect(r.status).toBe(202);
    expect((await r.json()).data.message).toBe(
      'If an enabled synthetic account exists, reset instructions are queued for the local mail sink.',
    );
  }
});
it('bounded JSON rejects oversized requests with no account creation', async () => {
  const p = await signedIdentity('Principal');
  expect((await call('accounts', 'POST', { large: 'x'.repeat(18000) }, p)).status).toBe(413);
});
