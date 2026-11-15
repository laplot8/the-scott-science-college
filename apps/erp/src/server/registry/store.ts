import 'server-only';
import { randomUUID } from 'node:crypto';
import type { mongo } from 'mongoose';
import { database, transaction } from '../db';
import { AppError } from '../http';
import { audit } from '../platform';
import { authorize, idSchema } from '../identity/policy';
import { digest } from '../identity/crypto';
import { SCHOOL, type Context, type Action, type Resource } from '../identity/types';
import type { RegistryRecord, Kind, Revision } from './schema';
export type Store = mongo.Db;
export type Tx = mongo.ClientSession;
export async function reference(db: Store, id: string, kind: Kind, tx?: Tx, active = true) {
  const row = await db
    .collection<RegistryRecord>('registryRecords')
    .findOne(
      { _id: id, schoolId: SCHOOL, 'data.kind': kind, ...(active ? { active: true } : {}) },
      { session: tx },
    );
  if (!row)
    throw new AppError('INVALID_REFERENCE', 409, `An active ${kind} reference is required.`);
  return row;
}
export async function change(
  db: Store,
  tx: Tx,
  actorId: string,
  resourceId: string,
  reason: string,
  before: unknown,
  after: unknown,
) {
  await db.collection<Revision>('registryRevisions').insertOne(
    {
      _id: randomUUID(),
      schoolId: SCHOOL,
      resourceId,
      actorId,
      reason,
      before,
      after,
      at: new Date(),
    },
    { session: tx },
  );
}
interface Receipt<T> {
  _id: string;
  payloadHash: string;
  result: T;
}
export async function write<T extends { id: string; version: number }>(
  context: Context,
  action: Action,
  key: string,
  payload: unknown,
  work: (db: Store, tx: Tx, actorId: string) => Promise<T>,
  resource?: (db: Store, tx: Tx) => Promise<Resource>,
) {
  if (!idSchema.safeParse(key).success)
    throw new AppError('IDEMPOTENCY_KEY_REQUIRED', 400, 'Provide a new UUID operation key.');
  const hash = digest(JSON.stringify(payload));
  return transaction(async (db, tx) => {
    const a = await authorize(
      context,
      action,
      resource
        ? await resource(db, tx)
        : {
            _id: SCHOOL,
            schoolId: SCHOOL,
            ...(action === 'registry.guardian' ? { classification: 'guardian' as const } : {}),
          },
      { db, tx, fence: true },
    );
    // All registry and scheduling writers share this fence, preventing write skew over relationships.
    const lock = await db
      .collection<{ _id: string; sequence: number }>('registryLocks')
      .updateOne({ _id: SCHOOL }, { $inc: { sequence: 1 } }, { session: tx });
    if (lock.matchedCount !== 1) throw new AppError('REGISTRY_MIGRATION_REQUIRED', 503);
    const receiptId = digest(`${a.user._id}:${action}:${key}`),
      receipts = db.collection<Receipt<T>>('idempotencyReceipts');
    const old = await receipts.findOne({ _id: receiptId }, { session: tx });
    if (old) {
      if (old.payloadHash !== hash) throw new AppError('IDEMPOTENCY_CONFLICT', 409);
      return old.result;
    }
    const result = await work(db, tx, a.user._id);
    await receipts.insertOne({ _id: receiptId, payloadHash: hash, result }, { session: tx });
    await audit(
      db,
      { actorId: a.user._id, action, resourceId: result.id, requestId: key, outcome: 'allowed' },
      tx,
    );
    return result;
  });
}
export async function registryManager(context: Context) {
  return authorize(context, 'registry.manage', { _id: SCHOOL, schoolId: SCHOOL });
}
export { database };
