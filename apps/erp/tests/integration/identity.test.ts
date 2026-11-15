import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as cryptography from '@/server/identity/crypto';
import { randomUUID } from 'node:crypto';
import { connection, database } from '@/server/db';
import { actor, authorize } from '@/server/identity/policy';
import {
  beginMfa,
  changePassword,
  completeReset,
  contextFromToken,
  login,
  logout,
  recoverMfa,
  requestReset,
  sessionView,
  verifyMfa,
} from '@/server/identity/auth';
import {
  createAccount,
  readAccount,
  readProtected,
  updateAccount,
} from '@/server/identity/accounts';
import { digest, opaqueToken, totp } from '@/server/identity/crypto';
import { dispatchResetMail } from '@/server/identity/mail';
import { SCHOOL, type User, type Session, type ScopeAssignment } from '@/server/identity/types';
import {
  guardTestDatabase,
  makeIdentity,
  protectedFile,
  scopeFor,
  signedIdentity,
} from '../fixtures';
beforeAll(async () => {
  await guardTestDatabase();
  await (await database()).collection('rateLimits').deleteMany({});
});
afterAll(async () => {
  await (await connection()).close();
});
const requestId = () => randomUUID();
it('competing account governance writes accept one version and revoke the prior session', async () => {
  const p = await signedIdentity('Principal'),
    target = await signedIdentity('Student');
  const results = await Promise.allSettled([
    updateAccount(
      p.context,
      target.id,
      { expectedVersion: 1, roles: [{ role: 'Teacher' }] },
      requestId(),
    ),
    updateAccount(p.context, target.id, { expectedVersion: 1, enabled: false }, requestId()),
  ]);
  expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
  const user = await (await database()).collection<User>('users').findOne({ _id: target.id });
  expect(user?.authorizationVersion).toBe(2);
  await expect(actor(target.context)).rejects.toMatchObject({ status: 401 });
});
it('a grant revoked during password hashing cannot commit an account creation', async () => {
  const p = await signedIdentity('Principal'),
    target = await signedIdentity('Principal'),
    input = {
      email: `race-${randomUUID()}@synthetic.test`,
      displayName: 'Synthetic Race',
      password: opaqueToken().slice(0, 32),
      roles: [{ role: 'Student' as const }],
    };
  let enter!: () => void, release!: () => void;
  const entered = new Promise<void>((r) => {
      enter = r;
    }),
    gate = new Promise<void>((r) => {
      release = r;
    });
  const original = cryptography.hashPassword;
  const spy = vi.spyOn(cryptography, 'hashPassword').mockImplementation(async (value) => {
    enter();
    await gate;
    return original(value);
  });
  try {
    const pending = createAccount(target.context, input, requestId());
    const observed = pending.then(
      () => ({ status: 200 }),
      (error) => ({ status: (error as { status: number }).status }),
    );
    await entered;
    await updateAccount(
      p.context,
      target.id,
      { expectedVersion: 1, roles: [{ role: 'Student' }] },
      requestId(),
    );
    release();
    expect((await observed).status).toBe(401);
    expect(
      await (await database()).collection<User>('users').countDocuments({ email: input.email }),
    ).toBe(0);
  } finally {
    release();
    spy.mockRestore();
  }
});
it('Student A cannot read Student B profile or protected file', async () => {
  const a = await signedIdentity('Student'),
    b = await makeIdentity('Student');
  expect(await readAccount(a.context, a.id)).toMatchObject({ id: a.id });
  await expect(readAccount(a.context, b.id)).rejects.toMatchObject({ status: 403 });
  const file = await protectedFile(b.id);
  await expect(readProtected(a.context, file._id, requestId())).rejects.toMatchObject({
    status: 404,
  });
});
it('Teacher is constrained to both section and subject with effective dates', async () => {
  const t = await signedIdentity('Teacher');
  await scopeFor(t.id);
  const good = await protectedFile(randomUUID(), {
    sectionId: 'section-a',
    subjectId: 'subject-a',
  });
  expect((await readProtected(t.context, good._id, requestId())).length).toBeGreaterThan(0);
  for (const extra of [
    { sectionId: 'section-b', subjectId: 'subject-a' },
    { sectionId: 'section-a', subjectId: 'subject-b' },
  ]) {
    const bad = await protectedFile(randomUUID(), extra);
    await expect(readProtected(t.context, bad._id, requestId())).rejects.toMatchObject({
      status: 404,
    });
  }
});
it('revoked and expired teaching scope is denied immediately', async () => {
  const t = await signedIdentity('Teacher'),
    scope = await scopeFor(t.id),
    file = await protectedFile(randomUUID(), {
      sectionId: scope.sectionId,
      subjectId: scope.subjectId,
    });
  const db = await database();
  await db
    .collection<ScopeAssignment>('scopeAssignments')
    .updateOne({ _id: scope._id }, { $set: { revoked: true } });
  await expect(readProtected(t.context, file._id, requestId())).rejects.toMatchObject({
    status: 404,
  });
  await db
    .collection<ScopeAssignment>('scopeAssignments')
    .updateOne({ _id: scope._id }, { $set: { revoked: false, validUntil: '2001-01-01' } });
  await expect(readProtected(t.context, file._id, requestId())).rejects.toMatchObject({
    status: 404,
  });
});
it('field gates conceal peer pay and guardian contacts even from generic Principal access', async () => {
  const t = await signedIdentity('Teacher'),
    p = await signedIdentity('Principal');
  const own = await protectedFile(t.id, { classification: 'payroll' });
  expect((await readProtected(t.context, own._id, requestId())).length).toBeGreaterThan(0);
  for (const identity of [t, p]) {
    const hidden = await protectedFile(randomUUID(), { classification: 'guardian' });
    await expect(readProtected(identity.context, hidden._id, requestId())).rejects.toMatchObject({
      status: 404,
    });
  }
  await expect(readProtected(p.context, own._id, requestId())).rejects.toMatchObject({
    status: 404,
  });
});
it('limited Principal authority and mixed-role finance access fail closed', async () => {
  const limited = await signedIdentity('Principal', { actions: ['profile.read'] });
  await expect(
    authorize(limited.context, 'identity.manage', { _id: SCHOOL, schoolId: SCHOOL }),
  ).rejects.toMatchObject({ status: 403 });
  const both = await signedIdentity('Principal', { roles: ['Clerk', 'Principal'] });
  await expect(
    authorize(both.context, 'finance.approve', {
      _id: randomUUID(),
      schoolId: SCHOOL,
      proposerId: both.id,
    }),
  ).rejects.toMatchObject({ code: 'SELF_APPROVAL_DENIED' });
  await expect(
    authorize(both.context, 'finance.approve', {
      _id: randomUUID(),
      schoolId: SCHOOL,
      proposerId: randomUUID(),
    }),
  ).rejects.toMatchObject({ status: 403 });
  const clerk = await signedIdentity('Clerk');
  await expect(
    authorize(clerk.context, 'finance.approve', {
      _id: randomUUID(),
      schoolId: SCHOOL,
      proposerId: randomUUID(),
    }),
  ).rejects.toMatchObject({ status: 403 });
});
it('legacy session cookies require fresh password sign-in after the auth change', async () => {
  const f = await signedIdentity('Principal');
  const db = await database();
  const sessions = db.collection<Session>('sessions');
  const row = (await sessions.findOne({ _id: f.context.tokenHash }))!;
  const legacyToken = opaqueToken();
  await sessions.insertOne({ ...row, _id: digest(`session:${legacyToken}`) });
  await expect(sessionView(contextFromToken(legacyToken))).rejects.toMatchObject({ status: 401 });
  await expect(
    authorize(f.context, 'identity.manage', { _id: SCHOOL, schoolId: SCHOOL }),
  ).resolves.toMatchObject({ user: { _id: f.id } });
});

it('existing accounts with authenticator records can sign in with their password', async () => {
  const f = await makeIdentity('Clerk');
  await (
    await database()
  )
    .collection('users')
    .updateOne(
      { email: f.email },
      { $set: { mfaEncrypted: 'retained-synthetic-record', mfaCounter: 1 } },
    );
  const signed = await login(f.email, f.password, requestId());
  expect(await sessionView(signed.context)).toMatchObject({ roles: ['Clerk'] });
});
it('role changes revoke sessions and cannot be self-assigned', async () => {
  const principal = await signedIdentity('Principal'),
    student = await signedIdentity('Student');
  await expect(
    updateAccount(
      principal.context,
      principal.id,
      { expectedVersion: 1, roles: [{ role: 'Student' }] },
      requestId(),
    ),
  ).rejects.toMatchObject({ status: 403 });
  await updateAccount(
    principal.context,
    student.id,
    { expectedVersion: 1, roles: [{ role: 'Teacher' }] },
    requestId(),
  );
  await expect(actor(student.context)).rejects.toMatchObject({ status: 401 });
  const next = await login(student.email, student.password, requestId());
  expect((await sessionView(next.context)).roles).toEqual(['Teacher']);
});
it('disabled, expired and credential-version sessions are rejected independent of TTL cleanup', async () => {
  for (const kind of ['disabled', 'expired', 'idle', 'credential']) {
    const f = await signedIdentity('Student'),
      db = await database();
    if (kind === 'disabled')
      await db.collection<User>('users').updateOne({ _id: f.id }, { $set: { enabled: false } });
    if (kind === 'credential')
      await db
        .collection<User>('users')
        .updateOne({ _id: f.id }, { $inc: { credentialVersion: 1 } });
    if (kind === 'expired')
      await db
        .collection<Session>('sessions')
        .updateOne({ _id: f.context.tokenHash }, { $set: { expiresAt: new Date(0) } });
    if (kind === 'idle')
      await db
        .collection<Session>('sessions')
        .updateOne({ _id: f.context.tokenHash }, { $set: { idleExpiresAt: new Date(0) } });
    await expect(actor(f.context)).rejects.toMatchObject({ status: 401 });
  }
});
it('password change rotates current session and invalidates concurrent logins', async () => {
  const f = await signedIdentity('Student'),
    second = await login(f.email, f.password, requestId()),
    next = opaqueToken().slice(0, 32),
    changed = await changePassword(f.context, f.password, next, requestId());
  await expect(actor(f.context)).rejects.toMatchObject({ status: 401 });
  await expect(actor(second.context)).rejects.toMatchObject({ status: 401 });
  expect((await actor(changed.context)).user._id).toBe(f.id);
  await expect(login(f.email, f.password, requestId())).rejects.toMatchObject({
    code: 'INVALID_CREDENTIALS',
  });
  expect((await login(f.email, next, requestId())).token).not.toBe(changed.token);
});
it('concurrent logins have independent opaque sessions and logout removes one', async () => {
  const f = await makeIdentity('Student');
  const [one, two] = await Promise.all([
    login(f.email, f.password, requestId()),
    login(f.email, f.password, requestId()),
  ]);
  expect(one.token).not.toBe(two.token);
  await logout(one.context, requestId());
  await expect(actor(one.context)).rejects.toMatchObject({ status: 401 });
  expect((await actor(two.context)).user._id).toBe(f.id);
});
it('invalid credentials throttle and lock account without granting a session', async () => {
  const f = await makeIdentity('Student');
  for (let i = 0; i < 5; i++)
    await expect(login(f.email, 'wrong', requestId())).rejects.toMatchObject({ status: 401 });
  await expect(login(f.email, f.password, requestId())).rejects.toMatchObject({ status: 401 });
  const user = await (await database()).collection<User>('users').findOne({ _id: f.id });
  expect(user?.lockedUntil?.getTime()).toBeGreaterThan(Date.now());
});
it('reset persists local mail, expires/consumes token, and revokes sessions', async () => {
  const f = await signedIdentity('Clerk'),
    jobId = await requestReset(f.email, requestId());
  await dispatchResetMail(jobId);
  const db = await database(),
    job = await db
      .collection('outboxEvents')
      .findOne(
        { kind: 'password-reset', state: 'DeliveredToLocalSink' },
        { sort: { completedAt: -1 } },
      );
  expect(job).not.toBeNull();
  const inbox = (await (await fetch('http://127.0.0.2:8035/api/v1/messages')).json()) as {
    messages: { ID: string; To: { Address: string }[] }[];
  };
  const entry = inbox.messages.find((m) => m.To.some((t) => t.Address === f.email));
  expect(entry).toBeDefined();
  const mail = (await (
    await fetch(`http://127.0.0.2:8035/api/v1/message/${entry!.ID}`)
  ).json()) as { Text: string };
  const token = mail.Text.match(/#token=([a-f0-9]{96})/)?.[1];
  expect(!!token).toBe(true);
  const nextPassword = opaqueToken().slice(0, 32);
  await completeReset(token!, nextPassword, requestId());
  const signed = await login(f.email, nextPassword, requestId());
  expect(await sessionView(signed.context)).toMatchObject({ roles: ['Clerk'] });
  await expect(actor(f.context)).rejects.toMatchObject({ status: 401 });
  await expect(
    completeReset(token!, opaqueToken().slice(0, 32), requestId()),
  ).rejects.toMatchObject({ code: 'RESET_INVALID' });
});
it('reset expiry is enforced before asynchronous TTL cleanup', async () => {
  const f = await signedIdentity('Student'),
    token = opaqueToken();
  await (
    await database()
  )
    .collection<{ _id: string; userId: string; credentialVersion: number; expiresAt: Date }>(
      'passwordResets',
    )
    .insertOne({
      _id: digest(`reset:v2:${token}`),
      userId: f.id,
      credentialVersion: 1,
      expiresAt: new Date(0),
    });
  await expect(completeReset(token, opaqueToken().slice(0, 32), requestId())).rejects.toMatchObject(
    { code: 'RESET_INVALID' },
  );
});
it('requires a new reset link after the authentication upgrade', async () => {
  const f = await signedIdentity('Clerk');
  const token = opaqueToken();
  await (
    await database()
  )
    .collection<{
      _id: string;
      schoolId: string;
      userId: string;
      credentialVersion: number;
      expiresAt: Date;
    }>('passwordResets')
    .insertOne({
      _id: digest(`reset:${token}`),
      schoolId: SCHOOL,
      userId: f.id,
      credentialVersion: 1,
      expiresAt: new Date(Date.now() + 900_000),
    });
  await expect(completeReset(token, opaqueToken().slice(0, 32), requestId())).rejects.toMatchObject(
    { code: 'RESET_INVALID' },
  );
  expect(await sessionView(f.context)).toMatchObject({ roles: ['Clerk'] });
});
it('account creation is authorized, schema validated and audit contains no credentials', async () => {
  const p = await signedIdentity('Principal'),
    student = await signedIdentity('Student'),
    input = {
      email: `new-${randomUUID()}@synthetic.test`,
      displayName: 'Synthetic Created Account',
      password: opaqueToken().slice(0, 32),
      roles: [{ role: 'Student' as const }],
    };
  await expect(createAccount(student.context, input, requestId())).rejects.toMatchObject({
    status: 403,
  });
  const created = await createAccount(p.context, input, requestId());
  expect(created.id).toBeTruthy();
  const events = JSON.stringify(
    await (await database()).collection('auditEvents').find({ resourceId: created.id }).toArray(),
  );
  expect(events).not.toContain(input.password);
  expect(events).not.toContain('passwordHash');
  expect(events).not.toContain(input.email);
  const user = await (await database()).collection<User>('users').findOne({ _id: created.id });
  expect(user?.passwordHash).not.toContain(input.password);
  expect(() => contextFromToken('website-token')).toThrow();
});

it('enforces privileged MFA enrollment, TOTP verification, single-use replay defense, and recovery codes', async () => {
  // 1. Privileged account without MFA has needsMfa = true and cannot perform privileged actions
  const f = await makeIdentity('Principal', { mfa: false });
  const loginResult = await login(f.email, f.password, requestId());
  const viewBefore = await sessionView(loginResult.context);
  expect(viewBefore.needsMfa).toBe(true);
  expect(viewBefore.mfaEnabled).toBe(false);

  await expect(
    authorize(loginResult.context, 'identity.manage', { _id: SCHOOL, schoolId: SCHOOL }),
  ).rejects.toMatchObject({
    status: 403,
    message: 'Complete multi-factor verification first.',
  });

  // 2. Begin MFA enrollment returns secret and otpauth URI
  const enrollment = await beginMfa(loginResult.context, f.password, requestId());
  expect(enrollment.secret).toBeTruthy();
  expect(enrollment.uri).toContain('otpauth://totp/');

  // 3. Confirm enrollment with valid TOTP code
  const code = totp(enrollment.secret);
  const enrolledResult = await verifyMfa(loginResult.context, code, requestId(), true);
  expect(enrolledResult.recoveryCodes).toHaveLength(8);
  const viewEnrolled = await sessionView(enrolledResult.context);
  expect(viewEnrolled.needsMfa).toBe(false);
  expect(viewEnrolled.mfaEnabled).toBe(true);

  // 4. Privileged actions are now authorized
  const actorAfter = await authorize(enrolledResult.context, 'identity.manage', {
    _id: SCHOOL,
    schoolId: SCHOOL,
  });
  expect(actorAfter.user._id).toBe(f.id);

  // 5. Replaying the exact same TOTP code in the same window is rejected
  await expect(verifyMfa(enrolledResult.context, code, requestId(), false)).rejects.toMatchObject({
    status: 400,
  });

  // 6. Emergency recovery code works and cannot be reused
  const recoveryCode = enrolledResult.recoveryCodes![0];
  const recovered = await recoverMfa(enrolledResult.context, recoveryCode, requestId());
  const viewRecovered = await sessionView(recovered.context);
  expect(viewRecovered.needsMfa).toBe(false);

  // Reusing the same recovery code must fail
  await expect(recoverMfa(recovered.context, recoveryCode, requestId())).rejects.toMatchObject({
    status: 400,
  });
});
