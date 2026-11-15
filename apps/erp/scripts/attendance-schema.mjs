import { checkMigration } from './local.mjs';
export const attendanceCollections = [
  'attendancePolicies',
  'attendanceSessions',
  'attendancePreviews',
  'studentAttendance',
  'leaveRequests',
  'employeeAttendance',
  'attendanceCorrections',
  'employeeCorrections',
];
export async function attendanceMigration(db) {
  const own = [
    { action: 'attendance.read', scope: 'own', fields: ['basic'] },
    { action: 'leave.request', scope: 'own', fields: ['basic'] },
  ];
  const grants = {
    Student: own,
    Teacher: [
      ...own,
      { action: 'attendance.take', scope: 'assigned', fields: ['basic'] },
      { action: 'attendance.correct.request', scope: 'assigned', fields: ['basic'] },
    ],
    Staff: own,
    Clerk: [...own, { action: 'attendance.employee.record', scope: 'office', fields: ['basic'] }],
    Principal: [
      ...own,
      ...[
        'attendance.monitor',
        'attendance.correct.review',
        'attendance.employee.record',
        'attendance.employee.verify',
        'leave.review',
        'attendance.policy',
      ].map((action) => ({ action, scope: 'school', fields: ['basic'] })),
    ],
  };
  const checksum = await checkMigration(db, 5, {
    collections: attendanceCollections,
    grants,
    indexes: [
      'session.occurrence.unique',
      'student.session.person.unique',
      'employee.kind.person.date.unique',
      'leave.person.dates',
      'preview.expiry.ttl0',
      'policy.active.unique',
    ],
  });
  for (const name of attendanceCollections)
    if (!(await db.listCollections({ name }).toArray()).length) await db.createCollection(name);
  await db
    .collection('attendanceSessions')
    .createIndex({ schoolId: 1, occurrenceId: 1 }, { unique: true });
  await db
    .collection('studentAttendance')
    .createIndex({ schoolId: 1, sessionId: 1, studentId: 1 }, { unique: true });
  await db
    .collection('employeeAttendance')
    .createIndex({ schoolId: 1, kind: 1, personId: 1, date: 1 }, { unique: true });
  await db
    .collection('leaveRequests')
    .createIndex({ schoolId: 1, personId: 1, start: 1, end: 1, state: 1 });
  await db
    .collection('attendancePreviews')
    .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await db
    .collection('attendancePolicies')
    .createIndex(
      { schoolId: 1, active: 1 },
      { unique: true, partialFilterExpression: { active: true } },
    );
  await db.collection('attendancePolicies').updateOne(
    { schoolId: 'scott-local-demo', active: true },
    {
      $setOnInsert: {
        _id: 'synthetic-attendance-v1',
        version: 1,
        syntheticOnly: true,
        mode: 'Period',
        initialBackdateDays: 7,
        correctionDays: 30,
        futureLeaveDays: 90,
        createdAt: new Date(),
      },
    },
    { upsert: true },
  );
  if (!(await db.collection('migrations').findOne({ version: 5 })))
    for (const [name, extra] of Object.entries(grants)) {
      const role = await db.collection('roles').findOne({ _id: name });
      if (!role) throw Error('SCHEDULING_ROLES_REQUIRED');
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
    { version: 5 },
    {
      $setOnInsert: { name: 'synthetic-attendance-leave', appliedAt: new Date() },
      $set: { checksum },
    },
    { upsert: true },
  );
}
export function attendancePrivileges(db) {
  return attendanceCollections.map((collection) => ({
    resource: { db, collection },
    actions: ['find', 'insert', 'update', 'remove'],
  }));
}
