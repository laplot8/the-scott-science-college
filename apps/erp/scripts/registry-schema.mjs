import { checkMigration } from './local.mjs';
export const registryCollections = [
  'registryRecords',
  'enrollments',
  'guardianContacts',
  'registryRevisions',
  'registryLocks',
];
export async function registryMigration(db) {
  const grants = {
    Student: [{ action: 'registry.read', scope: 'own', fields: ['basic'] }],
    Teacher: [
      { action: 'registry.read', scope: 'own', fields: ['basic'] },
      { action: 'registry.roster', scope: 'assigned', fields: ['basic'] },
    ],
    Staff: [{ action: 'registry.read', scope: 'own', fields: ['basic'] }],
    Clerk: [
      { action: 'registry.manage', scope: 'office', fields: ['basic'] },
      { action: 'registry.roster', scope: 'office', fields: ['basic'] },
      { action: 'registry.guardian', scope: 'office', fields: ['guardian'] },
    ],
    Principal: [
      { action: 'registry.manage', scope: 'school', fields: ['basic'] },
      { action: 'registry.roster', scope: 'school', fields: ['basic'] },
      { action: 'registry.guardian', scope: 'school', fields: ['guardian'] },
    ],
  };
  const checksum = await checkMigration(db, 3, {
    collections: registryCollections,
    grants,
    indexes: [
      'record.kind.code.unique',
      'record.user.unique',
      'enrollment.student.dates',
      'enrollment.section.dates',
      'scope.offering.dates',
      'revision.resource.at',
    ],
  });
  for (const name of registryCollections)
    if (!(await db.listCollections({ name }).toArray()).length) await db.createCollection(name);
  await db
    .collection('registryRecords')
    .createIndex({ schoolId: 1, 'data.kind': 1, 'data.code': 1 }, { unique: true });
  await db
    .collection('registryRecords')
    .createIndex(
      { schoolId: 1, 'data.kind': 1, 'data.userId': 1 },
      { unique: true, partialFilterExpression: { 'data.userId': { $type: 'string' } } },
    );
  await db.collection('enrollments').createIndex({ schoolId: 1, studentId: 1, start: 1, end: 1 });
  await db.collection('enrollments').createIndex({ schoolId: 1, sectionId: 1, start: 1, end: 1 });
  await db
    .collection('scopeAssignments')
    .createIndex({ schoolId: 1, offeringId: 1, validFrom: 1, validUntil: 1 });
  await db.collection('registryRevisions').createIndex({ schoolId: 1, resourceId: 1, at: -1 });
  await db
    .collection('registryLocks')
    .updateOne({ _id: 'scott-local-demo' }, { $setOnInsert: { sequence: 0 } }, { upsert: true });
  // Widen only untouched full-default synthetic assignments. Restricted assignments retain their exact grants.
  if (!(await db.collection('migrations').findOne({ version: 3 })))
    for (const [name, extra] of Object.entries(grants)) {
      const role = await db.collection('roles').findOne({ _id: name });
      if (!role) throw new Error('IDENTITY_MIGRATION_REQUIRED');
      const old = role.grants.filter((g) => !extra.some((e) => e.action === g.action)),
        next = [...old, ...extra];
      {
        for (const assignment of await db
          .collection('roleAssignments')
          .find({ roleId: name, enabled: true })
          .toArray()) {
          if (JSON.stringify(assignment.grants) === JSON.stringify(old)) {
            await db
              .collection('roleAssignments')
              .updateOne({ _id: assignment._id, grants: old }, { $set: { grants: next } });
            await db
              .collection('users')
              .updateOne(
                { _id: assignment.userId },
                { $inc: { authorizationVersion: 1, fence: 1 } },
              );
            await db.collection('sessions').deleteMany({ userId: assignment.userId });
          }
        }
        await db
          .collection('roles')
          .updateOne({ _id: name }, { $set: { grants: next }, $inc: { version: 1 } });
      }
    }
  await db
    .collection('migrations')
    .updateOne(
      { version: 3 },
      {
        $setOnInsert: { name: 'synthetic-academic-registry', appliedAt: new Date() },
        $set: { checksum },
      },
      { upsert: true },
    );
}
export function registryPrivileges(db) {
  return registryCollections.map((collection) => ({
    resource: { db, collection },
    actions:
      collection === 'registryRevisions'
        ? ['find', 'insert']
        : ['find', 'insert', 'update', 'remove'],
  }));
}
