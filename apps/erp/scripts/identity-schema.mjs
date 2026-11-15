import { foundationCollections, checkMigration } from './local.mjs';
const basic = ['basic'];
const own = [
  { action: 'profile.read', scope: 'own', fields: basic },
  { action: 'resource.read', scope: 'own', fields: basic },
  { action: 'report.read', scope: 'own', fields: basic },
];
export const definitions = [
  { _id: 'Student', enabled: true, version: 1, grants: own },
  {
    _id: 'Teacher',
    enabled: true,
    version: 1,
    grants: [
      ...own,
      { action: 'resource.read', scope: 'assigned', fields: basic },
      { action: 'report.read', scope: 'assigned', fields: basic },
      { action: 'resource.read', scope: 'own', fields: ['payroll'] },
      { action: 'payroll.read', scope: 'own', fields: ['payroll'] },
    ],
  },
  {
    _id: 'Staff',
    enabled: true,
    version: 1,
    grants: [
      ...own,
      { action: 'resource.read', scope: 'own', fields: ['payroll'] },
      { action: 'payroll.read', scope: 'own', fields: ['payroll'] },
    ],
  },
  {
    _id: 'Clerk',
    enabled: true,
    version: 1,
    grants: [
      ...own,
      { action: 'profile.read', scope: 'office', fields: basic },
      { action: 'finance.prepare', scope: 'office', fields: basic },
    ],
  },
  {
    _id: 'Principal',
    enabled: true,
    version: 1,
    grants: [
      ...own,
      ...[
        'identity.manage',
        'roles.manage',
        'profile.read',
        'resource.read',
        'report.read',
        'finance.prepare',
        'finance.approve',
      ].map((action) => ({ action, scope: 'school', fields: basic })),
    ],
  },
];
export const identityCollections = [
  'users',
  'roles',
  'roleAssignments',
  'sessions',
  'scopeAssignments',
  'protectedResources',
  'passwordResets',
  'bootstrapLocks',
];
export async function identityMigration(db) {
  const checksum = await checkMigration(db, 2, {
    collections: identityCollections,
    definitions,
    indexes: [
      'users.school.email.unique',
      'sessions.expiry.ttl0',
      'sessions.user',
      'roles.scope.effective',
      'scopeAssignments.section.subject.dates',
      'reset.expiry.ttl0',
      'outbox.id.unique',
    ],
  });
  for (const name of identityCollections)
    if (!(await db.listCollections({ name }).toArray()).length) await db.createCollection(name);
  await db.collection('users').createIndex({ schoolId: 1, email: 1 }, { unique: true });
  await db.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db.collection('sessions').createIndex({ userId: 1 });
  await db
    .collection('roleAssignments')
    .createIndex({ schoolId: 1, userId: 1, enabled: 1, validUntil: 1 });
  await db.collection('scopeAssignments').createIndex({
    schoolId: 1,
    userId: 1,
    sectionId: 1,
    subjectId: 1,
    validFrom: 1,
    validUntil: 1,
  });
  await db.collection('passwordResets').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db.collection('outboxEvents').createIndex({ id: 1 }, { unique: true });
  for (const role of definitions)
    await db
      .collection('roles')
      .updateOne({ _id: role._id }, { $setOnInsert: role }, { upsert: true });
  await db.collection('migrations').updateOne(
    { version: 2 },
    {
      $setOnInsert: { version: 2, name: 'identity-rbac-v1', appliedAt: new Date() },
      $set: { checksum },
    },
    { upsert: true },
  );
}
export function identityPrivileges(db) {
  return [...foundationCollections, ...identityCollections].map((collection) => ({
    resource: { db, collection },
    actions:
      collection === 'auditEvents'
        ? ['find', 'insert']
        : ['roles', 'migrations'].includes(collection)
          ? ['find']
          : ['find', 'insert', 'update', 'remove'],
  }));
}
