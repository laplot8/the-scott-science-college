import { checkMigration } from './local.mjs';

const collection = 'financeOwnerAssignments';

export function financeAccessPrivileges(db) {
  return [{ resource: { db, collection }, actions: ['find'] }];
}

export async function financeAccessMigration(db) {
  const version = 15;
  const checksum = await checkMigration(db, version, {
    collections: [collection],
    privileges: 'runtime-read-only',
  });
  if (!(await db.listCollections({ name: collection }).toArray()).length)
    await db.createCollection(collection);
  await db.collection('migrations').updateOne(
    { version },
    {
      $setOnInsert: { version, name: 'independent-owner-finance-v1', appliedAt: new Date() },
      $set: { checksum },
    },
    { upsert: true },
  );
}
