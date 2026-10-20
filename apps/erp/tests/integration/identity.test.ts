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
it('Principal without explicit grant is denied, and multi-role preparer cannot self-approve', async () => {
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
  expect(
    (
      await authorize(both.context, 'finance.approve', {
        _id: randomUUID(),
        schoolId: SCHOOL,
        proposerId: randomUUID(),
      })
    ).user._id,
  ).toBe(both.id);
  const clerk = await signedIdentity('Clerk');
  await expect(
    authorize(clerk.context, 'finance.approve', {
      _id: randomUUID(),
      schoolId: SCHOOL,
      proposerId: randomUUID(),
    }),
  ).rejects.toMatchObject({ status: 403 });
});
it('privileged password login cannot bypass MFA and enrollment requires password', async () => {
  const f = await makeIdentity('Principal'),
    s = await login(f.email, f.password, requestId());
  expect((await sessionView(s.context)).needsMfa).toBe(true);
  await expect(
    authorize(s.context, 'identity.manage', { _id: SCHOOL, schoolId: SCHOOL }),
  ).rejects.toMatchObject({ status: 403 });
  await expect(beginMfa(s.context, 'wrong', requestId())).rejects.toMatchObject({ status: 400 });
  const setup = await beginMfa(s.context, f.password, requestId()),
    verified = await verifyMfa(s.context, totp(setup.secret), requestId(), true);
  expect(verified.recoveryCodes).toHaveLength(8);
  expect((await sessionView(verified.context)).needsMfa).toBe(false);
  await expect(actor(s.context)).rejects.toMatchObject({ status: 401 });
  await expect(verifyMfa(verified.context, totp(setup.secret), requestId())).rejects.toMatchObject({
    code: 'MFA_INVALID',
  });
});
it('recovery code is single-use, keeps MFA and revokes other sessions', async () => {
  const f = await makeIdentity('Clerk', { mfa: true }),
    one = await login(f.email, f.password, requestId()),
    two = await login(f.email, f.password, requestId());
  const recovered = await recoverMfa(one.context, f.recovery, requestId());
  expect((await sessionView(recovered.context)).mfaEnabled).toBe(true);
  await expect(actor(two.context)).rejects.toMatchObject({ status: 401 });
  await expect(recoverMfa(recovered.context, f.recovery, requestId())).rejects.toMatchObject({
    code: 'RECOVERY_INVALID',
  });
});
it('nonprivileged enrolled users must also complete MFA after sign-in', async () => {
  const f = await makeIdentity('Student', { mfa: true }),
    s = await login(f.email, f.password, requestId());
  expect((await sessionView(s.context)).needsMfa).toBe(true);
  await expect(readAccount(s.context, f.id)).rejects.toMatchObject({ status: 403 });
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
it('reset persists local mail, expires/consumes token, revokes sessions and preserves MFA', async () => {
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
  expect(
    (await sessionView((await login(f.email, nextPassword, requestId())).context)).needsMfa,
  ).toBe(true);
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
      _id: digest(`reset:${token}`),
      userId: f.id,
      credentialVersion: 1,
      expiresAt: new Date(0),
    });
  await expect(completeReset(token, opaqueToken().slice(0, 32), requestId())).rejects.toMatchObject(
    { code: 'RESET_INVALID' },
  );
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
