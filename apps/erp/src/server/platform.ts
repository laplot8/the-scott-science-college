import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import type { mongo } from 'mongoose';
import { database } from './db';
import { AppError } from './http';
export interface AuditInput {
  actorId: string;
  action: string;
  resourceId: string;
  requestId: string;
  outcome: 'allowed' | 'denied';
}
export async function audit(db: mongo.Db, input: AuditInput, session?: mongo.ClientSession) {
  await db
    .collection('auditEvents')
    .insertOne({ eventId: randomUUID(), ...input, occurredAt: new Date() }, { session });
}
export async function rateLimit(key: string, limit: number, seconds: number) {
  const db = await database();
  const now = Date.now();
  const window = Math.floor(now / (seconds * 1000));
  const _id = createHash('sha256').update(`${key}:${window}`).digest('hex');
  let row;
  try {
    row = await db
      .collection<{ _id: string; count: number; expiresAt: Date }>('rateLimits')
      .findOneAndUpdate(
        { _id },
        {
          $inc: { count: 1 },
          $setOnInsert: { expiresAt: new Date((window + 2) * seconds * 1000) },
        },
        { upsert: true, returnDocument: 'after' },
      );
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
    row = await db
      .collection<{ _id: string; count: number }>('rateLimits')
      .findOneAndUpdate({ _id }, { $inc: { count: 1 } }, { returnDocument: 'after' });
  }
  if (!row || row.count > limit)
    throw new AppError('RATE_LIMITED', 429, 'Too many attempts. Try again later.');
}
export interface PrivateStore {
  putQuarantined(bytes: Uint8Array): Promise<string>;
  readAuthorized(key: string, actorId: string): Promise<Uint8Array>;
}
export interface BackgroundJob {
  id: string;
  kind: string;
  state: 'Pending' | 'Running' | 'Completed' | 'Failed';
  attempt: number;
}
export async function enqueue(
  db: mongo.Db,
  kind: string,
  resourceId: string,
  session: mongo.ClientSession,
) {
  const id = randomUUID();
  await db
    .collection('outboxEvents')
    .insertOne(
      { id, kind, resourceId, state: 'Pending', attempt: 0, createdAt: new Date() },
      { session },
    );
  return id;
}
