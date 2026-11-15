import { checkMigration } from './local.mjs';
export async function reportMigration(db) {
  const grants = {
    Teacher: [{ action: 'report.generate', scope: 'assigned', fields: ['basic'] }],
    Principal: ['report.generate', 'report.release'].map((action) => ({
      action,
      scope: 'school',
      fields: ['basic'],
    })),
  };
  const collections = [
    'reportPolicies',
    'reportSnapshots',
    'reportJobs',
    'reportArtifacts',
    'reportDownloadGrants',
    'reportWorkerLocks',
  ];
  const checksum = await checkMigration(db, 13, {
    collections,
    grants,
    indexes: [
      'snapshot.hash',
      'job.owner.dedup.expiry',
      'job.state.lease',
      'artifact.job.attempt',
      'download.hash.unique',
    ],
    syntheticPolicy: {
      artifactMinutes: 30,
      maxStudents: 50,
      maxAttempts: 3,
      studentReleaseEnabled: true,
    },
  });
  for (const name of collections)
    if (!(await db.listCollections({ name }).toArray()).length) await db.createCollection(name);
  await db.collection('reportSnapshots').createIndex({ schoolId: 1, hash: 1 });
  await db
    .collection('reportJobs')
    .createIndex({ schoolId: 1, ownerId: 1, dedupKey: 1, expiresAt: 1 });
  await db
    .collection('reportJobs')
    .createIndex({ schoolId: 1, state: 1, leaseUntil: 1, createdAt: 1 });
  await db.collection('reportArtifacts').createIndex({ schoolId: 1, jobId: 1, attempt: 1 });
  await db.collection('reportDownloadGrants').createIndex({ hash: 1 }, { unique: true });
  await db.collection('reportPolicies').updateOne(
    { _id: 'synthetic-report-policy-v1' },
    {
      $setOnInsert: {
        schoolId: 'scott-local-demo',
        version: 1,
        syntheticOnly: true,
        approval: 'SyntheticDemoOnly',
        artifactMinutes: 30,
        maxStudents: 50,
        maxAttempts: 3,
        studentReleaseEnabled: true,
      },
    },
    { upsert: true },
  );
  await db
    .collection('reportWorkerLocks')
    .updateOne(
      { _id: 'scott-local-demo' },
      { $setOnInsert: { leaseUntil: new Date(0), owner: '' } },
      { upsert: true },
    );
  if (!(await db.collection('migrations').findOne({ version: 13 })))
    for (const [name, extra] of Object.entries(grants)) {
      const role = await db.collection('roles').findOne({ _id: name });
      if (!role) throw Error('REPORT_ROLES_REQUIRED');
      const old = role.grants.filter((g) => !extra.some((e) => e.action === g.action)),
        next = [...old, ...extra];
      for (const a of await db
        .collection('roleAssignments')
        .find({ roleId: name, enabled: true })
        .toArray())
        if (JSON.stringify(a.grants) === JSON.stringify(old)) {
          const changed = await db
            .collection('roleAssignments')
            .updateOne({ _id: a._id, grants: old }, { $set: { grants: next } });
          if (changed.modifiedCount) {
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
    { version: 13 },
    {
      $setOnInsert: { name: 'private-synthetic-report-jobs', appliedAt: new Date() },
      $set: { checksum },
    },
    { upsert: true },
  );
  // Separate additive checksum: migration13 has already been applied locally.
  const queryIndexes = {
    jobOwnPage: { schoolId: 1, ownerId: 1, createdAt: -1, _id: 1 },
    jobReviewPage: { schoolId: 1, createdAt: -1, _id: 1 },
    jobExpiry: { schoolId: 1, expiresAt: 1, cleanedAt: 1 },
    ownArtifactExpiry: { schoolId: 1, studentId: 1, kind: 1, expiresAt: 1, createdAt: -1 },
  };
  const queryChecksum = await checkMigration(db, 14, { queryIndexes });
  for (const [name, keys] of Object.entries(queryIndexes))
    await db
      .collection(name === 'ownArtifactExpiry' ? 'reportArtifacts' : 'reportJobs')
      .createIndex(keys, { name });
  await db.collection('migrations').updateOne(
    { version: 14 },
    {
      $setOnInsert: { name: 'private-report-query-indexes', appliedAt: new Date() },
      $set: { checksum: queryChecksum },
    },
    { upsert: true },
  );
}
export function reportPrivileges(db) {
  return [
    'reportPolicies',
    'reportSnapshots',
    'reportJobs',
    'reportArtifacts',
    'reportDownloadGrants',
    'reportWorkerLocks',
  ].map((collection) => ({
    resource: { db, collection },
    actions: ['reportJobs', 'reportDownloadGrants'].includes(collection)
      ? ['find', 'insert', 'update']
      : collection === 'reportWorkerLocks'
        ? ['find', 'update']
        : collection === 'reportPolicies'
          ? ['find']
          : ['find', 'insert'],
  }));
}
