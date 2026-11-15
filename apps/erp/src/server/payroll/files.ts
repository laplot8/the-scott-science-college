import 'server-only';
import { randomUUID, createHash } from 'node:crypto';
import { z } from 'zod';
import { database, write, change, type Store, type Tx } from '../registry/store';
import { actor, authorize, idSchema } from '../identity/policy';
import { SCHOOL, type Context } from '../identity/types';
import { AppError } from '../http';
import { rateLimit } from '../platform';
import { privateLearningStore, validateFile } from '../learning/files';
import { scanFileBuffer } from '../antivirus';
import { expenseRecord } from './expenses';
import { conflict } from './service';
import { finishPrivateRead } from '../private-read';
export { fileBytes } from '../learning/files';
interface ExpenseFile {
  _id: string;
  schoolId: string;
  expenseId: string;
  ownerId: string;
  version: number;
  objectKey: string;
  digest: string;
  name: string;
  mime: string;
  bytes: number;
  attached: boolean;
  state: 'Quarantined' | 'Clean' | 'Rejected';
  scan: 'Pending' | 'Passed' | 'Rejected' | 'Unavailable';
  createdAt: Date;
}
const hash = (v: Uint8Array | string) => createHash('sha256').update(v).digest('hex');
async function parent(context: Context, id: string, db: Store, tx?: Tx, mutate = false) {
  const e = await expenseRecord(db, id, tx),
    a = await authorize(
      context,
      mutate ? 'expense.prepare' : 'expense.read',
      { _id: id, schoolId: SCHOOL },
      { db, tx },
    );
  if (mutate && (e.state !== 'Pending' || e.authorId !== a.user._id))
    throw new AppError(
      'FORBIDDEN',
      403,
      'Only the proposer may manage receipts on a Pending expense.',
    );
  return a.user._id;
}
async function quota(db: Store, ownerId: string, bytes: number, tx?: Tx, objectKey?: string) {
  const rows = await db
    .collection<ExpenseFile>('expenseFiles')
    .find({ schoolId: SCHOOL, ownerId }, { session: tx })
    .limit(51)
    .toArray();
  if (objectKey && rows.some((r) => r.objectKey === objectKey)) return;
  if (rows.length >= 50 || rows.reduce((s, r) => s + r.bytes, 0) + bytes > 1048576)
    conflict('Expense receipt quota:50 retained files/1MiB per actor.');
}
export async function uploadExpenseFile(
  context: Context,
  expenseId: string,
  name: string,
  mime: string,
  bytes: Uint8Array,
  key: string,
) {
  idSchema.parse(expenseId);
  idSchema.parse(key);
  validateFile(name, mime, bytes.length);
  const db = await database(),
    ownerId = await parent(context, expenseId, db, undefined, true),
    objectKey = hash(`expense-receipt:${ownerId}:${key}`),
    digest = hash(bytes);
  await rateLimit(`expense-file:${ownerId}`, 30, 60);
  await quota(db, ownerId, bytes.length, undefined, objectKey);
  await privateLearningStore.put(objectKey, bytes);
  return write(
    context,
    'expense.prepare',
    key,
    { type: 'expenseFile', expenseId, name, mime, digest },
    async (db, tx, who) => {
      await parent(context, expenseId, db, tx, true);
      await quota(db, who, bytes.length, tx);
      const row: ExpenseFile = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        expenseId,
        ownerId: who,
        version: 1,
        objectKey,
        digest,
        name,
        mime,
        bytes: bytes.length,
        attached: true,
        state: 'Quarantined',
        scan: 'Pending',
        createdAt: new Date(),
      };
      await db.collection<ExpenseFile>('expenseFiles').insertOne(row, { session: tx });
      await change(db, tx, who, row._id, 'Quarantine synthetic expense receipt', null, {
        expenseId,
        name,
        bytes: bytes.length,
      });
      return { id: row._id, version: 1 };
    },
  );
}
export async function scanExpenseFile(
  context: Context,
  id: string,
  raw: unknown,
  key: string,
  unlink = false,
) {
  idSchema.parse(id);
  const version = z.object({ version: z.int().positive() }).strict().parse(raw).version;
  const db = await database(),
    f = await db.collection<ExpenseFile>('expenseFiles').findOne({ _id: id, schoolId: SCHOOL });
  if (!f) throw new AppError('NOT_FOUND', 404);
  const who = await parent(context, f.expenseId, db, undefined, true);
  if (who !== f.ownerId) throw new AppError('NOT_FOUND', 404);
  let scan: ExpenseFile['scan'] = 'Pending';
  if (!unlink)
    try {
      const bytes = await privateLearningStore.read(f.objectKey);
      scan =
        hash(bytes) === f.digest ? await scanFileBuffer(bytes) : 'Rejected';
    } catch {
      scan = 'Unavailable';
    }
  return write(
    context,
    'expense.prepare',
    key,
    { type: 'expenseFileScan', id, version, unlink },
    async (db, tx, who) => {
      const old = await db
        .collection<ExpenseFile>('expenseFiles')
        .findOne(
          { _id: id, schoolId: SCHOOL, ownerId: who, version, attached: true },
          { session: tx },
        );
      if (!old) conflict('Receipt version changed.');
      await parent(context, old.expenseId, db, tx, true);
      const after: ExpenseFile = {
        ...old,
        version: old.version + 1,
        ...(unlink
          ? { attached: false }
          : {
              scan,
              state: scan === 'Passed' ? 'Clean' : scan === 'Rejected' ? 'Rejected' : 'Quarantined',
            }),
      };
      await db
        .collection<ExpenseFile>('expenseFiles')
        .replaceOne({ _id: id, version }, after, { session: tx });
      await change(
        db,
        tx,
        who,
        id,
        unlink ? 'Unlink retained expense receipt' : 'Scan synthetic expense receipt',
        { scan: old.scan, state: old.state },
        { scan: after.scan, state: after.state, attached: after.attached },
      );
      return { id, version: after.version };
    },
  );
}
export async function expenseFileRows(context: Context, expenseId: string) {
  const db = await database(),
    who = await parent(context, expenseId, db),
    e = await expenseRecord(db, expenseId),
    rows = await db
      .collection<ExpenseFile>('expenseFiles')
      .find({ schoolId: SCHOOL, expenseId, attached: true })
      .limit(51)
      .toArray();
  if (rows.length > 50) conflict('Receipt catalog requires pagination.');
  return rows.map((f) => ({
    id: f._id,
    version: f.version,
    name: f.name,
    bytes: f.bytes,
    state: f.state,
    scan: f.scan,
    canChange: f.ownerId === who && e.state === 'Pending',
  }));
}
export async function downloadExpenseFile(context: Context, id: string) {
  idSchema.parse(id);
  const db = await database(),
    f = await db
      .collection<ExpenseFile>('expenseFiles')
      .findOne({ _id: id, schoolId: SCHOOL, attached: true, state: 'Clean', scan: 'Passed' });
  if (!f) throw new AppError('NOT_FOUND', 404);
  await actor(context, db);
  await parent(context, f.expenseId, db);
  const bytes = await privateLearningStore.read(f.objectKey);
  await finishPrivateRead(context, db, 'expenseFiles', f, bytes, { expenseId: f.expenseId }, () =>
    parent(context, f.expenseId, db),
  );
  return { bytes, name: f.name, mime: f.mime };
}
