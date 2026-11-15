import { checkMigration } from './local.mjs';
export const feeCollections = [
  'feePlans',
  'financeApprovals',
  'feeEntries',
  'feeAllocations',
  'feeReceipts',
];
export async function feeMigration(db) {
  const grants = {
    Student: [{ action: 'fees.read', scope: 'own', fields: ['basic'] }],
    Clerk: [{ action: 'fees.read', scope: 'office', fields: ['basic'] }],
    Principal: [{ action: 'fees.read', scope: 'school', fields: ['basic'] }],
  };
  const checksum = await checkMigration(db, 9, {
    collections: feeCollections,
    grants,
    indexes: [
      'plan.code.version.unique',
      'charge.period.unique',
      'payment.reference.unique',
      'reversal.original.unique',
      'allocation.event.charge.unique',
      'receipt.payment.unique',
      'approval.state',
    ],
  });
  for (const name of feeCollections)
    if (!(await db.listCollections({ name }).toArray()).length) await db.createCollection(name);
  await db
    .collection('feePlans')
    .createIndex({ schoolId: 1, code: 1, version: 1 }, { unique: true });
  await db
    .collection('feeEntries')
    .createIndex(
      { schoolId: 1, studentId: 1, planId: 1, period: 1 },
      { unique: true, partialFilterExpression: { kind: 'Charge' } },
    );
  await db
    .collection('feeEntries')
    .createIndex(
      { schoolId: 1, reference: 1 },
      { unique: true, partialFilterExpression: { kind: 'Payment' } },
    );
  await db
    .collection('feeEntries')
    .createIndex(
      { schoolId: 1, originalId: 1 },
      { unique: true, partialFilterExpression: { originalId: { $type: 'string' } } },
    );
  await db.collection('feeEntries').createIndex({ schoolId: 1, studentId: 1, createdAt: 1 });
  await db
    .collection('feeAllocations')
    .createIndex({ schoolId: 1, eventId: 1, chargeId: 1 }, { unique: true });
  await db.collection('feeAllocations').createIndex({ schoolId: 1, studentId: 1, chargeId: 1 });
  await db.collection('feeReceipts').createIndex({ schoolId: 1, paymentId: 1 }, { unique: true });
  await db.collection('feeReceipts').createIndex({ schoolId: 1, number: 1 }, { unique: true });
  await db.collection('financeApprovals').createIndex({ schoolId: 1, state: 1, createdAt: -1 });
  if (!(await db.collection('migrations').findOne({ version: 9 })))
    for (const [name, extra] of Object.entries(grants)) {
      const role = await db.collection('roles').findOne({ _id: name });
      if (!role) throw Error('COMMUNICATION_ROLES_REQUIRED');
      const old = role.grants.filter((g) => !extra.some((e) => e.action === g.action)),
        next = [...old, ...extra];
      for (const a of await db
        .collection('roleAssignments')
        .find({ roleId: name, enabled: true })
        .toArray())
        if (JSON.stringify(a.grants) === JSON.stringify(old)) {
          const r = await db
            .collection('roleAssignments')
            .updateOne({ _id: a._id, grants: old }, { $set: { grants: next } });
          if (r.modifiedCount) {
            await db
              .collection('users')
              .updateOne({ _id: a.userId }, { $inc: { authorizationVersion: 1, fence: 1 } });
            await db.collection('sessions').deleteMany({ userId: a.userId });
          }
        }
      await db
        .collection('roles')
        .updateOne({ _id: name }, { $set: { grants: next }, $inc: { version: 1 } });
    }
  await db.collection('migrations').updateOne(
    { version: 9 },
    {
      $setOnInsert: { name: 'synthetic-exact-fee-ledger', appliedAt: new Date() },
      $set: { checksum },
    },
    { upsert: true },
  );
}
export function feePrivileges(db) {
  return feeCollections.map((collection) => ({
    resource: { db, collection },
    actions: collection === 'financeApprovals' ? ['find', 'insert', 'update'] : ['find', 'insert'],
  }));
}
