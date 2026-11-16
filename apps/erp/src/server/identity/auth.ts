import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { mongo } from 'mongoose';
import { database, transaction } from '../db';
import { AppError } from '../http';
import { audit, rateLimit } from '../platform';
import { actor, accountDto } from './policy';
import { ownerFinanceAssignment } from './finance-access';
import {
  decrypt,
  digest,
  DUMMY_HASH,
  encrypt,
  equal,
  hashPassword,
  newMfaSecret,
  opaqueToken,
  validCounter,
  verifyPassword,
} from './crypto';
import { SCHOOL, type Actor, type Context, type Session, type User } from './types';
export const passwordSchema = z
  .string()
  .min(15, 'Use at least 15 characters.')
  .max(128, 'Use at most 128 characters.');
export const emailSchema = z
  .email()
  .max(180)
  .transform((v) => v.trim().toLowerCase())
  .refine(
    (v) => v.endsWith('.test') || v.endsWith('.invalid'),
    'Only synthetic .test or .invalid addresses are enabled.',
  );
export function csrf(context: Context) {
  return digest(`csrf:${context.tokenHash}`);
}
export function checkCsrf(context: Context, value: string | null) {
  if (!value || !equal(csrf(context), value)) throw new AppError('CSRF_DENIED', 403);
}
async function newSession(
  db: mongo.Db,
  user: User,
  requestId: string,
  tx: mongo.ClientSession,
  verified = false,
) {
  const token = opaqueToken(),
    now = new Date();
  const context = contextFromToken(token);
  const row: Session = {
    _id: context.tokenHash,
    schoolId: SCHOOL,
    userId: user._id,
    credentialVersion: user.credentialVersion,
    authorizationVersion: user.authorizationVersion,
    createdAt: now,
    expiresAt: new Date(now.getTime() + 8 * 60 * 60 * 1000),
    idleExpiresAt: new Date(now.getTime() + 30 * 60 * 1000),
    ...(verified ? { mfaVerifiedAt: now } : {}),
  };
  await db.collection<Session>('sessions').insertOne(row, { session: tx });
  await audit(
    db,
    {
      actorId: user._id,
      action: 'session.created',
      resourceId: user._id,
      requestId,
      outcome: 'allowed',
    },
    tx,
  );
  return { token, context };
}
export function contextFromToken(token: string | undefined): Context {
  if (!token || !/^[a-f0-9]{96}$/.test(token))
    throw new AppError('UNAUTHORIZED', 401, 'Sign in to the ERP.');
  // Require a fresh sign-in when transitioning from legacy sessions.
  return { tokenHash: digest(`session:v2:${token}`) };
}
export async function sessionView(context: Context) {
  const db = await database();
  const a = await actor(context, db, undefined, true);
  const owner = await ownerFinanceAssignment(db, a);
  return {
    ...accountDto(a),
    actions: [
      ...new Set([
        ...a.assignments.flatMap((r) => r.grants.map((g) => g.action)),
        ...(owner?.permissions ?? []),
      ]),
    ],
    csrf: csrf(context),
  };
}
export async function login(email: string, password: string, requestId: string) {
  await rateLimit('login:global', 80, 900);
  await rateLimit(`login:${digest(email)}`, 10, 900);
  const db = await database();
  const user = await db.collection<User>('users').findOne({ schoolId: SCHOOL, email });
  const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!valid || !user || !user.enabled || (user.lockedUntil && user.lockedUntil > new Date())) {
    if (user) {
      const failed = await db
        .collection<User>('users')
        .findOneAndUpdate(
          { _id: user._id },
          { $inc: { failedLogins: 1 } },
          { returnDocument: 'after' },
        );
      if (failed && failed.failedLogins >= 5)
        await db
          .collection<User>('users')
          .updateOne(
            { _id: user._id },
            { $set: { lockedUntil: new Date(Date.now() + 15 * 60 * 1000) } },
          );
    }
    await audit(db, {
      actorId: user?._id ?? 'anonymous',
      action: 'auth.login',
      resourceId: 'identity',
      requestId,
      outcome: 'denied',
    });
    throw new AppError(
      'INVALID_CREDENTIALS',
      401,
      'Unable to sign in. Check your credentials or try again later.',
    );
  }
  return transaction(async (store, tx) => {
    const current = await store.collection<User>('users').findOneAndUpdate(
      {
        _id: user._id,
        enabled: true,
        passwordHash: user.passwordHash,
        credentialVersion: user.credentialVersion,
        authorizationVersion: user.authorizationVersion,
      },
      { $set: { failedLogins: 0 }, $unset: { lockedUntil: '' }, $inc: { fence: 1 } },
      { session: tx, returnDocument: 'after' },
    );
    if (!current) throw new AppError('INVALID_CREDENTIALS', 401);
    const result = await newSession(store, current, requestId, tx);
    await actor(result.context, store, tx);
    return result;
  });
}
export async function logout(context: Context, requestId: string) {
  const db = await database();
  const a = await actor(context);
  await db.collection<Session>('sessions').deleteOne({ _id: context.tokenHash });
  await audit(db, {
    actorId: a.user._id,
    action: 'auth.logout',
    resourceId: a.user._id,
    requestId,
    outcome: 'allowed',
  });
}
export async function beginMfa(context: Context, password: string, requestId: string) {
  const a = await actor(context);
  await rateLimit(`mfa:enroll:${a.user._id}`, 5, 600);
  if (a.user.mfaEncrypted)
    throw new AppError(
      'MFA_ALREADY_ENABLED',
      409,
      'MFA is already enabled. Use verification or a recovery code.',
    );
  if (!(await verifyPassword(password, a.user.passwordHash)))
    throw new AppError('INVALID_CREDENTIALS', 400, 'Current password was not accepted.');
  const secret = newMfaSecret();
  const db = await database();
  await db.collection<Session>('sessions').updateOne(
    { _id: context.tokenHash },
    {
      $set: {
        pendingMfa: encrypt(secret),
        pendingMfaExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    },
  );
  await audit(db, {
    actorId: a.user._id,
    action: 'mfa.enrollment.started',
    resourceId: a.user._id,
    requestId,
    outcome: 'allowed',
  });
  return {
    secret,
    uri: `otpauth://totp/ScottERP:${encodeURIComponent(a.user.email)}?secret=${secret}&issuer=ScottERP&algorithm=SHA1&digits=6&period=30`,
  };
}
export async function verifyMfa(context: Context, code: string, requestId: string, enroll = false) {
  const a = await actor(context);
  await rateLimit(`mfa:${a.user._id}`, 8, 300);
  const encrypted = enroll ? a.session.pendingMfa : a.user.mfaEncrypted;
  if (
    !encrypted ||
    (enroll &&
      (!a.session.pendingMfaExpiresAt ||
        a.session.pendingMfaExpiresAt < new Date() ||
        a.user.mfaEncrypted))
  )
    throw new AppError('MFA_NOT_READY', 409);
  const counter = validCounter(decrypt(encrypted), code);
  if (counter === null || (!enroll && counter <= (a.user.mfaCounter ?? -1)))
    throw new AppError('MFA_INVALID', 400, 'Invalid, expired or already-used verification code.');
  const recovery = enroll
    ? Array.from({ length: 8 }, () => opaqueToken().slice(0, 24).toUpperCase())
    : undefined;
  return transaction(async (db, tx) => {
    const current = await actor(context, db, tx);
    if (current.user.credentialVersion !== a.user.credentialVersion)
      throw new AppError('AUTHORIZATION_CHANGED', 409);
    const filter = enroll
      ? { _id: a.user._id, mfaEncrypted: { $exists: false } }
      : {
          _id: a.user._id,
          mfaEncrypted: encrypted,
          $or: [{ mfaCounter: { $lt: counter } }, { mfaCounter: { $exists: false } }],
        };
    const updated = await db.collection<User>('users').findOneAndUpdate(
      filter,
      {
        $set: {
          mfaCounter: counter,
          ...(enroll
            ? {
                mfaEncrypted: encrypted,
                recoveryHashes: recovery!.map((c) => digest(`recovery:${c}`)),
              }
            : {}),
        },
        $inc: { fence: 1 },
      },
      { session: tx, returnDocument: 'after' },
    );
    if (!updated) throw new AppError('MFA_REPLAY', 409);
    if (enroll)
      await db.collection<Session>('sessions').deleteMany({ userId: a.user._id }, { session: tx });
    else
      await db
        .collection<Session>('sessions')
        .deleteOne({ _id: context.tokenHash }, { session: tx });
    const result = await newSession(db, updated, requestId, tx, true);
    await audit(
      db,
      {
        actorId: a.user._id,
        action: enroll ? 'mfa.enrolled' : 'mfa.verified',
        resourceId: a.user._id,
        requestId,
        outcome: 'allowed',
      },
      tx,
    );
    return { ...result, ...(recovery ? { recoveryCodes: recovery } : {}) };
  });
}
export async function recoverMfa(context: Context, code: string, requestId: string) {
  const a = await actor(context);
  await rateLimit(`mfa:${a.user._id}`, 8, 300);
  const hashed = digest(`recovery:${code.trim().toUpperCase()}`);
  return transaction(async (db, tx) => {
    await actor(context, db, tx);
    const updated = await db
      .collection<User>('users')
      .findOneAndUpdate(
        { _id: a.user._id, enabled: true, recoveryHashes: hashed },
        { $pull: { recoveryHashes: hashed }, $inc: { fence: 1 } },
        { session: tx, returnDocument: 'after' },
      );
    if (!updated)
      throw new AppError('RECOVERY_INVALID', 400, 'Invalid or already-used recovery code.');
    await db.collection<Session>('sessions').deleteMany({ userId: a.user._id }, { session: tx });
    const result = await newSession(db, updated, requestId, tx, true);
    await audit(
      db,
      {
        actorId: a.user._id,
        action: 'mfa.recovered',
        resourceId: a.user._id,
        requestId,
        outcome: 'allowed',
      },
      tx,
    );
    return result;
  });
}
function requireVerified(a: Actor) {
  if (
    a.needsMfa ||
    (a.privileged &&
      (!a.session.mfaVerifiedAt || Date.now() - a.session.mfaVerifiedAt.getTime() > 15 * 60 * 1000))
  )
    throw new AppError('MFA_REQUIRED', 403, 'Complete fresh MFA verification.');
}
export async function changePassword(
  context: Context,
  currentPassword: string,
  password: string,
  requestId: string,
) {
  const a = await actor(context);
  requireVerified(a);
  await rateLimit(`password:${a.user._id}`, 5, 900);
  if (!(await verifyPassword(currentPassword, a.user.passwordHash)))
    throw new AppError('INVALID_CREDENTIALS', 400, 'Current password was not accepted.');
  const hash = await hashPassword(password);
  return transaction(async (db, tx) => {
    const live = await actor(context, db, tx);
    requireVerified(live);
    const updated = await db.collection<User>('users').findOneAndUpdate(
      {
        _id: a.user._id,
        credentialVersion: a.user.credentialVersion,
        authorizationVersion: a.user.authorizationVersion,
      },
      {
        $set: { passwordHash: hash, mustChangePassword: false, lastPasswordChange: new Date() },
        $inc: { credentialVersion: 1, fence: 1 },
      },
      { session: tx, returnDocument: 'after' },
    );
    if (!updated) throw new AppError('AUTHORIZATION_CHANGED', 409);
    await db.collection<Session>('sessions').deleteMany({ userId: a.user._id }, { session: tx });
    await db.collection('passwordResets').deleteMany({ userId: a.user._id }, { session: tx });
    const result = await newSession(db, updated, requestId, tx, !!live.session.mfaVerifiedAt);
    await audit(
      db,
      {
        actorId: a.user._id,
        action: 'password.changed',
        resourceId: a.user._id,
        requestId,
        outcome: 'allowed',
      },
      tx,
    );
    return result;
  });
}
export async function requestReset(email: string, requestId: string) {
  await rateLimit('reset:global', 30, 900);
  await rateLimit(`reset:${digest(email)}`, 3, 900);
  const db = await database();
  const user = await db
    .collection<User>('users')
    .findOne({ schoolId: SCHOOL, email, enabled: true });
  if (!user) return;
  const token = opaqueToken(),
    id = randomUUID();
  await transaction(async (store, tx) => {
    await store
      .collection<{
        _id: string;
        schoolId: string;
        userId: string;
        credentialVersion: number;
        expiresAt: Date;
      }>('passwordResets')
      .insertOne(
        {
          _id: digest(`reset:v2:${token}`),
          schoolId: SCHOOL,
          userId: user._id,
          credentialVersion: user.credentialVersion,
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
        { session: tx },
      );
    await store.collection('outboxEvents').insertOne(
      {
        id,
        kind: 'password-reset',
        state: 'Pending',
        attempt: 0,
        nextAttemptAt: new Date(),
        payloadEncrypted: encrypt(JSON.stringify({ email, token })),
        createdAt: new Date(),
      },
      { session: tx },
    );
    await audit(
      store,
      {
        actorId: user._id,
        action: 'password.reset.requested',
        resourceId: user._id,
        requestId,
        outcome: 'allowed',
      },
      tx,
    );
  });
  return id;
}
export async function completeReset(token: string, password: string, requestId: string) {
  if (!/^[a-f0-9]{96}$/.test(token)) throw new AppError('RESET_INVALID', 400);
  await rateLimit('reset:complete', 20, 900);
  const hashed = await hashPassword(password);
  await transaction(async (db, tx) => {
    const reset = await db
      .collection<{
        _id: string;
        userId: string;
        credentialVersion: number;
        expiresAt: Date;
        usedAt?: Date;
      }>('passwordResets')
      .findOneAndUpdate(
        {
          _id: digest(`reset:v2:${token}`),
          expiresAt: { $gt: new Date() },
          usedAt: { $exists: false },
        },
        { $set: { usedAt: new Date() } },
        { session: tx, returnDocument: 'before' },
      );
    if (!reset)
      throw new AppError(
        'RESET_INVALID',
        400,
        'This reset link is invalid, expired or already used.',
      );
    const result = await db.collection<User>('users').updateOne(
      {
        _id: reset.userId,
        schoolId: SCHOOL,
        enabled: true,
        credentialVersion: reset.credentialVersion,
      },
      {
        $set: {
          passwordHash: hashed,
          failedLogins: 0,
          mustChangePassword: false,
          lastPasswordChange: new Date(),
        },
        $unset: { lockedUntil: '' },
        $inc: { credentialVersion: 1, fence: 1 },
      },
      { session: tx },
    );
    if (!result.modifiedCount) throw new AppError('RESET_INVALID', 400);
    await db.collection<Session>('sessions').deleteMany({ userId: reset.userId }, { session: tx });
    await audit(
      db,
      {
        actorId: reset.userId,
        action: 'password.reset.completed',
        resourceId: reset.userId,
        requestId,
        outcome: 'allowed',
      },
      tx,
    );
  });
}
