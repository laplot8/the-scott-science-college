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
  digest,
  DUMMY_HASH,
  encrypt,
  equal,
  hashPassword,
  opaqueToken,
  verifyPassword,
} from './crypto';
import { SCHOOL, type Context, type Session, type User } from './types';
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
async function newSession(db: mongo.Db, user: User, requestId: string, tx: mongo.ClientSession) {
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
export async function changePassword(
  context: Context,
  currentPassword: string,
  password: string,
  requestId: string,
) {
  const a = await actor(context);
  await rateLimit(`password:${a.user._id}`, 5, 900);
  if (!(await verifyPassword(currentPassword, a.user.passwordHash)))
    throw new AppError('INVALID_CREDENTIALS', 400, 'Current password was not accepted.');
  const hash = await hashPassword(password);
  return transaction(async (db, tx) => {
    await actor(context, db, tx);
    const updated = await db.collection<User>('users').findOneAndUpdate(
      {
        _id: a.user._id,
        credentialVersion: a.user.credentialVersion,
        authorizationVersion: a.user.authorizationVersion,
      },
      { $set: { passwordHash: hash }, $inc: { credentialVersion: 1, fence: 1 } },
      { session: tx, returnDocument: 'after' },
    );
    if (!updated) throw new AppError('AUTHORIZATION_CHANGED', 409);
    await db.collection<Session>('sessions').deleteMany({ userId: a.user._id }, { session: tx });
    await db.collection('passwordResets').deleteMany({ userId: a.user._id }, { session: tx });
    const result = await newSession(db, updated, requestId, tx);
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
        $set: { passwordHash: hashed, failedLogins: 0 },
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
