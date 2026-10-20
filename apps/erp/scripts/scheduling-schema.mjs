import { checkMigration } from './local.mjs';
export const schedulingCollections = [
  'scheduleSettings',
  'timetableVersions',
  'scheduleOccurrences',
];
export async function schedulingMigration(db) {
  const grants = {
    Student: [{ action: 'schedule.read', scope: 'own', fields: ['basic'] }],
    Teacher: [{ action: 'schedule.read', scope: 'own', fields: ['basic'] }],
    Staff: [{ action: 'schedule.read', scope: 'own', fields: ['basic'] }],
    Clerk: [{ action: 'schedule.read', scope: 'office', fields: ['basic'] }],
    Principal: [
      { action: 'schedule.read', scope: 'school', fields: ['basic'] },
      { action: 'schedule.manage', scope: 'school', fields: ['basic'] },
      { action: 'schedule.publish', scope: 'school', fields: ['basic'] },
      { action: 'schedule.availability', scope: 'school', fields: ['basic'] },
    ],
  };
  const checksum = await checkMigration(db, 4, {
    collections: schedulingCollections,
    grants,
    indexes: [
      'settings.kind.code.unique',
      'calendar.year.date.unique',
      'eligibility.teacher.subject.dates',
      'availability.teacher.date',
      'versions.year.window.state',
      'occurrences.version.slot.unique',
      'occurrences.date.time.teacher.section.room',
    ],
  });
  for (const name of schedulingCollections)
    if (!(await db.listCollections({ name }).toArray()).length) await db.createCollection(name);
  await db
    .collection('scheduleSettings')
    .createIndex({ schoolId: 1, 'data.kind': 1, 'data.code': 1 }, { unique: true });
  await db
    .collection('scheduleSettings')
    .createIndex(
      { schoolId: 1, 'data.yearId': 1, 'data.date': 1 },
      { unique: true, partialFilterExpression: { 'data.kind': 'SchoolDayCalendar' } },
    );
  await db.collection('scheduleSettings').createIndex({
    schoolId: 1,
    'data.teacherId': 1,
    'data.subjectId': 1,
    'data.start': 1,
    'data.end': 1,
  });
  await db
    .collection('scheduleSettings')
    .createIndex({ schoolId: 1, 'data.teacherId': 1, 'data.date': 1 });
  await db
    .collection('timetableVersions')
    .createIndex({ schoolId: 1, yearId: 1, start: 1, end: 1, state: 1 });
  await db
    .collection('scheduleOccurrences')
    .createIndex({ schoolId: 1, versionId: 1, slotId: 1 }, { unique: true });
  await db.collection('scheduleOccurrences').createIndex({
    schoolId: 1,
    date: 1,
    startMinute: 1,
    endMinute: 1,
    teacherId: 1,
    sectionId: 1,
    roomId: 1,
  });
  if (!(await db.collection('migrations').findOne({ version: 4 })))
    for (const [name, extra] of Object.entries(grants)) {
      const role = await db.collection('roles').findOne({ _id: name });
      if (!role) throw Error('REGISTRY_ROLES_REQUIRED');
      const old = role.grants.filter((g) => !extra.some((e) => e.action === g.action)),
        next = [...old, ...extra];
      for (const assignment of await db
        .collection('roleAssignments')
        .find({ roleId: name, enabled: true })
        .toArray())
        if (JSON.stringify(assignment.grants) === JSON.stringify(old)) {
          const changed = await db
            .collection('roleAssignments')
            .updateOne({ _id: assignment._id, grants: old }, { $set: { grants: next } });
          if (changed.modifiedCount) {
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
  await db.collection('migrations').updateOne(
    { version: 4 },
    {
      $setOnInsert: { name: 'verified-local-scheduling', appliedAt: new Date() },
      $set: { checksum },
    },
    { upsert: true },
  );
}
export function schedulingPrivileges(db) {
  return schedulingCollections.map((collection) => ({
    resource: { db, collection },
    actions:
      collection === 'scheduleOccurrences'
        ? ['find', 'insert']
        : ['find', 'insert', 'update', 'remove'],
  }));
}
