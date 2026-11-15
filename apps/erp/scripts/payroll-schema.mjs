import { checkMigration } from './local.mjs';
export const payrollCollections = [
  'salaryContracts',
  'salaryAdjustments',
  'payrollApprovals',
  'payrollPeriods',
  'payrollRuns',
  'payrollLines',
  'payrollBonusClaims',
  'payrollAdjustmentClaims',
  'payrollLedger',
  'extraLectureAssignments',
  'extraLectureVerifications',
  'expenseEntries',
  'expenseFiles',
];
const basic = ['basic'],
  payroll = ['payroll'];
export async function payrollMigration(db) {
  const office = [
    ...['payroll.office', 'payroll.prepare'].map((action) => ({
      action,
      scope: 'office',
      fields: payroll,
    })),
    ...['expense.read', 'expense.prepare'].map((action) => ({
      action,
      scope: 'office',
      fields: basic,
    })),
  ];
  const grants = {
    Teacher: [
      { action: 'replacement.read', scope: 'own', fields: basic },
      { action: 'replacement.claim', scope: 'own', fields: basic },
    ],
    Clerk: office,
    Principal: [
      ...office,
      { action: 'payroll.review', scope: 'school', fields: payroll },
      ...[
        'replacement.read',
        'replacement.manage',
        'replacement.verify',
        'expense.review',
        'finance.summary',
      ].map((action) => ({ action, scope: 'school', fields: basic })),
    ],
  };
  const checksum = await checkMigration(db, 10, {
    collections: payrollCollections,
    grants,
    indexes: [
      'contract.person.version.unique',
      'payroll.period.unique',
      'line.person.period.unique',
      'bonus.claim.unique',
      'adjustment.claim.unique',
      'ledger.source.kind.unique',
      'ledger.reference.unique',
      'ledger.reversal.unique',
      'replacement.occurrence.active.unique',
      'verification.assignment.unique',
      'file.object.unique',
    ],
  });
  for (const name of payrollCollections)
    if (!(await db.listCollections({ name }).toArray()).length) await db.createCollection(name);
  await db
    .collection('salaryContracts')
    .createIndex({ schoolId: 1, personId: 1, version: 1 }, { unique: true });
  await db
    .collection('salaryContracts')
    .createIndex({ schoolId: 1, personId: 1, start: 1, end: 1 });
  await db
    .collection('payrollPeriods')
    .createIndex({ schoolId: 1, start: 1, end: 1 }, { unique: true });
  await db
    .collection('payrollLines')
    .createIndex({ schoolId: 1, personId: 1, periodId: 1 }, { unique: true });
  await db.collection('payrollLines').createIndex({ schoolId: 1, ownerId: 1, approvedAt: -1 });
  await db
    .collection('payrollBonusClaims')
    .createIndex({ schoolId: 1, bonusId: 1 }, { unique: true });
  await db
    .collection('payrollAdjustmentClaims')
    .createIndex({ schoolId: 1, adjustmentId: 1 }, { unique: true });
  await db
    .collection('payrollLedger')
    .createIndex({ schoolId: 1, sourceId: 1, kind: 1 }, { unique: true });
  await db
    .collection('payrollLedger')
    .createIndex(
      { schoolId: 1, reference: 1 },
      { unique: true, partialFilterExpression: { reference: { $type: 'string' } } },
    );
  await db
    .collection('payrollLedger')
    .createIndex(
      { schoolId: 1, originalId: 1 },
      { unique: true, partialFilterExpression: { originalId: { $type: 'string' } } },
    );
  await db.collection('extraLectureAssignments').createIndex(
    { schoolId: 1, occurrenceId: 1 },
    {
      unique: true,
      partialFilterExpression: { state: { $in: ['Assigned', 'Claimed', 'Verified'] } },
    },
  );
  await db
    .collection('extraLectureAssignments')
    .createIndex({ schoolId: 1, teacherId: 1, date: 1, startMinute: 1, endMinute: 1 });
  await db
    .collection('extraLectureVerifications')
    .createIndex({ schoolId: 1, assignmentId: 1 }, { unique: true });
  await db.collection('expenseFiles').createIndex({ objectKey: 1 }, { unique: true });
  await db.collection('expenseFiles').createIndex({ schoolId: 1, expenseId: 1, attached: 1 });
  for (const name of ['payrollApprovals', 'payrollRuns', 'expenseEntries'])
    await db.collection(name).createIndex({ schoolId: 1, state: 1, createdAt: -1 });
  if (!(await db.collection('migrations').findOne({ version: 10 })))
    for (const [name, extra] of Object.entries(grants)) {
      const role = await db.collection('roles').findOne({ _id: name });
      if (!role) throw Error('FEES_ROLES_REQUIRED');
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
    { version: 10 },
    {
      $setOnInsert: { name: 'synthetic-payroll-replacements-khata', appliedAt: new Date() },
      $set: { checksum },
    },
    { upsert: true },
  );
}
export function payrollPrivileges(db) {
  return payrollCollections.map((collection) => ({
    resource: { db, collection },
    actions: [
      'payrollApprovals',
      'payrollRuns',
      'extraLectureAssignments',
      'expenseEntries',
      'expenseFiles',
    ].includes(collection)
      ? ['find', 'insert', 'update']
      : ['find', 'insert'],
  }));
}
