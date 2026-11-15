import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
export const root = resolve(import.meta.dirname, '../../..');
export const local = resolve(root, '.local/erp');
export const app = resolve(root, 'apps/erp');
export function state() {
  return JSON.parse(readFileSync(resolve(local, 'infrastructure.json'), 'utf8'));
}
export function assertTarget(name, mode) {
  if (
    !/^scott_erp_(demo|test_[a-z0-9_]+)$/.test(name) ||
    (mode === 'LOCAL_TEST') !== name.startsWith('scott_erp_test_') ||
    !['DEMO', 'LOCAL_TEST'].includes(mode)
  )
    throw new Error('ERP_LOCAL_TARGET_REFUSED');
}
export function uri(s, db, identity = 'runtime') {
  assertTarget(db, db === 'scott_erp_demo' ? 'DEMO' : 'LOCAL_TEST');
  const user = s.databases[db]?.[identity];
  if (!user) throw new Error('ERP_IDENTITY_NOT_PROVISIONED');
  const target = new URL(`mongodb://127.0.0.1:27028/${db}`);
  target.username = user.username;
  target.password = user.password;
  target.searchParams.set('authSource', db);
  target.searchParams.set('replicaSet', 'scottErpLocal');
  return target.href;
}
export const foundationCollections = [
  'healthProbes',
  'auditEvents',
  'outboxEvents',
  'idempotencyReceipts',
  'rateLimits',
  'migrations',
];
export async function migrate(db) {
  const checksum = await checkMigration(db, 1, {
    collections: foundationCollections,
    indexes: [
      'audit.eventId.unique',
      'outbox.state.nextAttempt.lease',
      'rateLimits.expires.ttl0',
      'migrations.version.unique',
    ],
  });
  for (const name of foundationCollections)
    if (!(await db.listCollections({ name }).toArray()).length) await db.createCollection(name);
  await db.collection('auditEvents').createIndex({ eventId: 1 }, { unique: true });
  await db.collection('outboxEvents').createIndex({ state: 1, nextAttemptAt: 1, leaseUntil: 1 });
  await db.collection('rateLimits').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db.collection('migrations').createIndex({ version: 1 }, { unique: true });
  await db.collection('migrations').updateOne(
    { version: 1 },
    {
      $setOnInsert: { version: 1, name: 'platform-collections-v1', appliedAt: new Date() },
      $set: { checksum },
    },
    { upsert: true },
  );
}
export async function checkMigration(db, version, descriptor) {
  const checksum = createHash('sha256').update(JSON.stringify(descriptor)).digest('hex');
  const previous = await db.collection('migrations').findOne({ version });
  if (previous?.checksum && previous.checksum !== checksum)
    throw new Error('MIGRATION_CHECKSUM_MISMATCH');
  return checksum;
}
