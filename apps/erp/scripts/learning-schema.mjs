import { checkMigration } from './local.mjs';
export const learningCollections = [
  'learningItems',
  'learningSubmissions',
  'learningFiles',
  'learningPolicies',
];
export async function learningMigration(db) {
  const own = { action: 'learning.read', scope: 'own', fields: ['basic'] };
  const grants = {
    Student: [own, { action: 'learning.submit', scope: 'own', fields: ['basic'] }],
    Teacher: [
      own,
      ...['learning.write', 'learning.review'].map((action) => ({
        action,
        scope: 'assigned',
        fields: ['basic'],
      })),
    ],
    Principal: ['learning.monitor', 'learning.policy'].map((action) => ({
      action,
      scope: 'school',
      fields: ['basic'],
    })),
  };
  const checksum = await checkMigration(db, 6, {
    collections: learningCollections,
    grants,
    indexes: [
      'item.audience.date',
      'submission.item.student.unique',
      'file.object.unique',
      'file.parent',
      'policy.active.unique',
    ],
  });
  for (const name of learningCollections)
    if (!(await db.listCollections({ name }).toArray()).length) await db.createCollection(name);
  await db
    .collection('learningItems')
    .createIndex({ schoolId: 1, sectionId: 1, date: 1, state: 1, publishAt: 1 });
  await db.collection('learningItems').createIndex({ schoolId: 1, teacherUserId: 1, date: -1 });
  await db
    .collection('learningSubmissions')
    .createIndex({ schoolId: 1, itemId: 1, studentId: 1 }, { unique: true });
  await db.collection('learningFiles').createIndex({ objectKey: 1 }, { unique: true });
  await db.collection('learningFiles').createIndex({ schoolId: 1, parentId: 1, attached: 1 });
  await db
    .collection('learningPolicies')
    .createIndex(
      { schoolId: 1, active: 1 },
      { unique: true, partialFilterExpression: { active: true } },
    );
  await db.collection('learningPolicies').updateOne(
    { schoolId: 'scott-local-demo', active: true },
    {
      $setOnInsert: {
        _id: 'synthetic-learning-v1',
        version: 1,
        syntheticOnly: true,
        editDays: 7,
        lateMode: 'Reject',
        createdAt: new Date(),
      },
    },
    { upsert: true },
  );
  if (!(await db.collection('migrations').findOne({ version: 6 })))
    for (const [name, extra] of Object.entries(grants)) {
      const role = await db.collection('roles').findOne({ _id: name });
      if (!role) throw Error('ATTENDANCE_ROLES_REQUIRED');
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
    { version: 6 },
    {
      $setOnInsert: { name: 'synthetic-private-learning', appliedAt: new Date() },
      $set: { checksum },
    },
    { upsert: true },
  );
}
export function learningPrivileges(db) {
  return learningCollections.map((collection) => ({
    resource: { db, collection },
    actions: ['find', 'insert', 'update', 'remove'],
  }));
}
