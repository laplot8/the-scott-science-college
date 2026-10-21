import { checkMigration } from './local.mjs';
export async function actionMigration(db) {
  const checksum = await checkMigration(db, 12, {
    collections: ['aiActionProposals', 'aiActionReceipts'],
    version: 1,
    receipts: 'immutable',
    payloads: 'encrypted',
  });
  for (const name of ['aiActionProposals', 'aiActionReceipts'])
    if (!(await db.listCollections({ name }).toArray()).length) await db.createCollection(name);
  await db
    .collection('aiActionProposals')
    .createIndex({ schoolId: 1, actorId: 1, tokenHash: 1, createdAt: -1 });
  await db
    .collection('aiActionReceipts')
    .createIndex({ schoolId: 1, proposalId: 1 }, { unique: true });
  await db
    .collection('migrations')
    .updateOne(
      { version: 12 },
      { $setOnInsert: { name: 'guarded-ai-actions', appliedAt: new Date() }, $set: { checksum } },
      { upsert: true },
    );
}
export function actionPrivileges(db) {
  return [
    { resource: { db, collection: 'aiActionProposals' }, actions: ['find', 'insert', 'update'] },
    { resource: { db, collection: 'aiActionReceipts' }, actions: ['find', 'insert'] },
  ];
}
