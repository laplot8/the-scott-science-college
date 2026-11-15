import { checkMigration } from './local.mjs';
export async function aiMigration(db) {
  const checksum = await checkMigration(db, 11, {
    collection: 'aiQueryLogs',
    indexes: ['owner.createdAt'],
    runtime: ['find', 'insert'],
    content: 'metadata-only-no-transcripts',
  });
  if (!(await db.listCollections({ name: 'aiQueryLogs' }).toArray()).length)
    await db.createCollection('aiQueryLogs');
  await db
    .collection('aiQueryLogs')
    .createIndex({ schoolId: 1, ownerId: 1, createdAt: -1, _id: 1 });
  await db.collection('migrations').updateOne(
    { version: 11 },
    {
      $setOnInsert: { name: 'private-read-assistant-metadata', appliedAt: new Date() },
      $set: { checksum },
    },
    { upsert: true },
  );
}
export function aiPrivileges(db) {
  return [{ resource: { db, collection: 'aiQueryLogs' }, actions: ['find', 'insert'] }];
}
