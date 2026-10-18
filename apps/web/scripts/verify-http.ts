import './environment';
import { randomBytes, randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { connectDb } from '../src/lib/db/connection';
import { EditorialUser } from '../src/models';
import { hashPassword } from '../src/lib/auth/crypto';
const origin = 'http://localhost:3000';
const db = await connectDb();
const suffix = randomUUID();
const created: string[] = [];
async function request(path: string, options: RequestInit = {}) {
  return fetch(origin + path, {
    ...options,
    headers: {
      Origin: origin,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
}
try {
  assert.equal((await request('/api/health')).status, 200);
  assert.equal((await request('/api/editor/content')).status, 401);
  for (const role of ['Admin', 'Editor'] as const) {
    const email = `${role.toLowerCase()}-${suffix}@example.test`;
    const password = randomBytes(24).toString('hex');
    await EditorialUser.create({
      email,
      displayName: `Development ${role} fixture`,
      role,
      passwordHash: await hashPassword(password),
    });
    created.push(email);
    const wrong = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password: 'incorrect-password' }),
    });
    assert.equal(wrong.status, 401);
    const login = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    assert.equal(login.status, 200);
    const setCookie = login.headers.get('set-cookie') ?? '';
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Strict/i);
    const cookie = setCookie.split(';')[0];
    assert.equal(
      (await request('/api/editor/content', { headers: { Cookie: cookie } })).status,
      200,
    );
    assert.equal(
      (await request('/api/editor/review', { headers: { Cookie: cookie } })).status,
      role === 'Admin' ? 200 : 403,
    );
    const draft = await request('/api/editor/content', {
      method: 'POST',
      headers: { Cookie: cookie },
      body: JSON.stringify({
        kind: 'news',
        title: 'Development smoke fixture',
        slug: `dev-smoke-${role.toLowerCase()}-${suffix}`,
      }),
    });
    assert.equal(draft.status, 201);
    const crossOrigin = await fetch(origin + '/api/editor/content', {
      method: 'POST',
      headers: {
        Origin: 'https://external.test',
        Cookie: cookie,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ kind: 'news', title: 'Synthetic fixture', slug: 'fixture-' + suffix }),
    });
    assert.equal(crossOrigin.status, 403);
    const logout = await request('/api/auth/logout', {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    assert.equal(logout.status, 200);
    assert.equal(
      (await request('/api/editor/content', { headers: { Cookie: cookie } })).status,
      401,
    );
    console.log(
      `PASS: ${role} sign-in, cookie flags, role scope, draft creation, CSRF rejection and revoked session.`,
    );
  }
  const invalid = await request('/api/contact', {
    method: 'POST',
    body: JSON.stringify({ consent: false }),
  });
  assert.equal(invalid.status, 422);
  assert.equal(invalid.headers.get('cache-control'), 'no-store');
  assert.equal(
    (await request('/api/uploads', { method: 'POST', body: 'unsupported' })).status,
    415,
  );
  console.log(
    'PASS: health, anonymous rejection, validation, no-store responses and unsupported upload.',
  );
} finally {
  await EditorialUser.updateMany({ email: { $in: created } }, { $set: { enabled: false } });
  await db.disconnect();
}
