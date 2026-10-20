import { checkMigration } from './local.mjs';
export const assessmentCollections = [
  'assessments',
  'assessmentMarks',
  'assessmentPublications',
  'gradeSchemes',
  'assessmentPolicies',
];
export async function assessmentMigration(db) {
  const own = { action: 'assessment.read', scope: 'own', fields: ['basic'] };
  const grants = {
    Student: [own],
    Teacher: [own, { action: 'assessment.write', scope: 'assigned', fields: ['basic'] }],
    Principal: ['assessment.review', 'assessment.monitor', 'assessment.policy'].map((action) => ({
      action,
      scope: 'school',
      fields: ['basic'],
    })),
  };
  const checksum = await checkMigration(db, 7, {
    collections: assessmentCollections,
    grants,
    indexes: [
      'assessment.teacher.date',
      'marks.assessment.revision.student.unique',
      'publication.assessment.number.unique',
      'policy.active.unique',
    ],
    protected: ['assessmentPublications', 'gradeSchemes'],
  });
  for (const name of assessmentCollections)
    if (!(await db.listCollections({ name }).toArray()).length) await db.createCollection(name);
  await db.collection('assessments').createIndex({ schoolId: 1, teacherUserId: 1, date: -1 });
  await db
    .collection('assessmentMarks')
    .createIndex({ schoolId: 1, assessmentId: 1, revision: 1, studentId: 1 }, { unique: true });
  await db
    .collection('assessmentPublications')
    .createIndex({ schoolId: 1, assessmentId: 1, number: 1 }, { unique: true });
  await db
    .collection('assessmentPublications')
    .createIndex({ schoolId: 1, 'marks.studentId': 1, 'assessment.date': -1 });
  await db
    .collection('assessmentPolicies')
    .createIndex(
      { schoolId: 1, active: 1 },
      { unique: true, partialFilterExpression: { active: true } },
    );
  await db.collection('assessmentPolicies').updateOne(
    { schoolId: 'scott-local-demo', active: true },
    {
      $setOnInsert: {
        _id: 'synthetic-assessment-v1',
        version: 1,
        syntheticOnly: true,
        editDays: 30,
        correctionDays: 90,
        allowNotRecorded: false,
        reviewerRole: 'Principal',
        independentReview: true,
      },
    },
    { upsert: true },
  );
  if (!(await db.collection('migrations').findOne({ version: 7 })))
    for (const [name, extra] of Object.entries(grants)) {
      const role = await db.collection('roles').findOne({ _id: name });
      if (!role) throw Error('LEARNING_ROLES_REQUIRED');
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
    { version: 7 },
    {
      $setOnInsert: { name: 'synthetic-controlled-assessments', appliedAt: new Date() },
      $set: { checksum },
    },
    { upsert: true },
  );
}
export function assessmentPrivileges(db) {
  return assessmentCollections.map((collection) => ({
    resource: { db, collection },
    actions: ['assessmentPublications', 'gradeSchemes'].includes(collection)
      ? ['find', 'insert']
      : ['find', 'insert', 'update', 'remove'],
  }));
}
