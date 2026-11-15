import 'server-only';
import mongoose from 'mongoose';
import { AsyncLocalStorage } from 'node:async_hooks';
import { config } from './config';
const globalState = globalThis as typeof globalThis & {
  erpConnection?: Promise<mongoose.Connection>;
};
export async function connection() {
  const c = config();
  globalState.erpConnection ??= mongoose
    .createConnection(c.ERP_MONGODB_URI, {
      dbName: c.ERP_DATABASE_NAME,
      maxPoolSize: 8,
      serverSelectionTimeoutMS: 4000,
      autoIndex: false,
      autoCreate: false,
      bufferCommands: false,
      monitorCommands: c.ERP_MODE === 'LOCAL_TEST' && process.env.ERP_QUERY_BASELINE === '1',
    })
    .asPromise()
    .catch(() => {
      globalState.erpConnection = undefined;
      throw new Error('ERP_DATABASE_UNAVAILABLE');
    });
  return globalState.erpConnection;
}
export async function database() {
  const c = await connection();
  if (!c.db) throw new Error('ERP_DATABASE_UNAVAILABLE');
  return c.db;
}
export async function transaction<T>(
  work: (db: mongoose.mongo.Db, session: mongoose.mongo.ClientSession) => Promise<T>,
): Promise<T> {
  const current = composedTransaction.getStore();
  if (current) return work(current.db, current.session);
  const c = await connection();
  const session = await c.startSession();
  try {
    return await session.withTransaction(
      async () => composedTransaction.run({ db: c.db!, session }, () => work(c.db!, session)),
      {
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' },
        maxCommitTimeMS: 5000,
      },
    );
  } finally {
    await session.endSession();
  }
}
// Server-only composition: canonical domain writers keep their existing guards and receipts.
const composedTransaction = new AsyncLocalStorage<{
  db: mongoose.mongo.Db;
  session: mongoose.mongo.ClientSession;
}>();
export async function previewTransaction<T>(
  work: (db: mongoose.mongo.Db, session: mongoose.mongo.ClientSession) => Promise<T>,
): Promise<T> {
  if (composedTransaction.getStore()) throw new Error('NESTED_PREVIEW_REFUSED');
  const c = await connection(),
    session = await c.startSession();
  try {
    session.startTransaction({
      readConcern: { level: 'snapshot' },
      writeConcern: { w: 'majority' },
    });
    return await composedTransaction.run({ db: c.db!, session }, () => work(c.db!, session));
  } finally {
    if (session.inTransaction()) await session.abortTransaction();
    await session.endSession();
  }
}
export async function readiness() {
  const db = await database();
  const hello = await db.admin().command({ hello: 1 });
  if (hello.setName !== 'scottErpLocal' || !hello.isWritablePrimary)
    throw new Error('ERP_TRANSACTIONS_UNAVAILABLE');
  const session = await (await connection()).startSession();
  try {
    session.startTransaction();
    await db.collection('healthProbes').insertOne({ at: new Date() }, { session });
    await session.abortTransaction();
  } finally {
    await session.endSession();
  }
  const migration = await db.collection('migrations').findOne({ version: 1 });
  if (!migration) throw new Error('ERP_MIGRATION_REQUIRED');
  if (!(await db.collection('migrations').findOne({ version: 2 })))
    throw new Error('ERP_IDENTITY_MIGRATION_REQUIRED');
  if (!(await db.collection('migrations').findOne({ version: 3 })))
    throw new Error('ERP_REGISTRY_MIGRATION_REQUIRED');
  if (!(await db.collection('migrations').findOne({ version: 4 })))
    throw new Error('ERP_SCHEDULING_MIGRATION_REQUIRED');
  if (!(await db.collection('migrations').findOne({ version: 5 })))
    throw new Error('ERP_ATTENDANCE_MIGRATION_REQUIRED');
  if (!(await db.collection('migrations').findOne({ version: 6 })))
    throw new Error('ERP_LEARNING_MIGRATION_REQUIRED');
  if (!(await db.collection('migrations').findOne({ version: 7 })))
    throw new Error('ERP_ASSESSMENT_MIGRATION_REQUIRED');
  if (!(await db.collection('migrations').findOne({ version: 8 })))
    throw new Error('ERP_COMMUNICATION_MIGRATION_REQUIRED');
  if (!(await db.collection('migrations').findOne({ version: 9 })))
    throw new Error('ERP_FEES_MIGRATION_REQUIRED');
  if (!(await db.collection('migrations').findOne({ version: 10 })))
    throw new Error('ERP_PAYROLL_MIGRATION_REQUIRED');
  if (!(await db.collection('migrations').findOne({ version: 11 })))
    throw new Error('ERP_AI_READ_MIGRATION_REQUIRED');
  if (!(await db.collection('migrations').findOne({ version: 12 })))
    throw new Error('ERP_AI_ACTION_MIGRATION_REQUIRED');
  if (!(await db.collection('migrations').findOne({ version: 13 })))
    throw new Error('ERP_REPORT_MIGRATION_REQUIRED');
  if (!(await db.collection('migrations').findOne({ version: 14 })))
    throw new Error('ERP_REPORT_INDEX_MIGRATION_REQUIRED');
  if (!(await db.collection('migrations').findOne({ version: 15 })))
    throw new Error('ERP_FINANCE_ACCESS_MIGRATION_REQUIRED');
}
