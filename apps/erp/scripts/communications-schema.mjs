import { checkMigration } from './local.mjs';
export const communicationCollections = [
  'erpNotices',
  'noticeRecipients',
  'erpNotifications',
  'supportTickets',
  'supportMessages',
  'supportHandlers',
  'communicationFiles',
];
export async function communicationMigration(db) {
  const own = [
    ...['notice.read', 'notification.manage'].map((action) => ({
      action,
      scope: 'own',
      fields: ['basic'],
    })),
    ...['ticket.read', 'ticket.create', 'ticket.reply'].map((action) => ({
      action,
      scope: 'own',
      fields: ['support'],
    })),
  ];
  const office = [
    { action: 'ticket.triage', scope: 'office', fields: ['basic'] },
    { action: 'ticket.handle', scope: 'office', fields: ['support'] },
  ];
  const grants = {
    Student: own,
    Teacher: [...own, { action: 'notice.write', scope: 'assigned', fields: ['basic'] }],
    Staff: own,
    Clerk: [...own, ...office],
    Principal: [
      ...own,
      ...office,
      ...['notice.manage', 'notice.review', 'ticket.configure', 'communication.dispatch'].map(
        (action) => ({ action, scope: 'school', fields: ['basic'] }),
      ),
    ],
  };
  const checksum = await checkMigration(db, 8, {
    collections: communicationCollections,
    grants,
    indexes: [
      'notice.state.date',
      'notice.recipient.unique',
      'notification.event.recipient.unique',
      'notification.unread',
      'ticket.reference.unique',
      'ticket.reporter',
      'handler.category.user.active.unique',
      'file.object.unique',
      'thread.ticket.time',
    ],
  });
  for (const name of communicationCollections)
    if (!(await db.listCollections({ name }).toArray()).length) await db.createCollection(name);
  await db.collection('erpNotices').createIndex({ schoolId: 1, state: 1, start: 1, end: 1 });
  await db
    .collection('noticeRecipients')
    .createIndex({ schoolId: 1, noticeId: 1, noticeVersion: 1, userId: 1 }, { unique: true });
  await db
    .collection('erpNotifications')
    .createIndex({ schoolId: 1, recipientId: 1, sourceEventId: 1 }, { unique: true });
  await db
    .collection('erpNotifications')
    .createIndex({ schoolId: 1, recipientId: 1, readAt: 1, createdAt: -1 });
  await db
    .collection('supportTickets')
    .createIndex({ schoolId: 1, reference: 1 }, { unique: true });
  await db.collection('supportTickets').createIndex({ schoolId: 1, reporterId: 1, updatedAt: -1 });
  await db.collection('supportMessages').createIndex({ schoolId: 1, ticketId: 1, createdAt: 1 });
  await db
    .collection('supportHandlers')
    .createIndex(
      { schoolId: 1, category: 1, userId: 1, active: 1 },
      { unique: true, partialFilterExpression: { active: true } },
    );
  await db.collection('communicationFiles').createIndex({ objectKey: 1 }, { unique: true });
  await db
    .collection('communicationFiles')
    .createIndex({ schoolId: 1, parentId: 1, attached: 1, visibility: 1 });
  if (!(await db.collection('migrations').findOne({ version: 8 })))
    for (const [name, extra] of Object.entries(grants)) {
      const role = await db.collection('roles').findOne({ _id: name });
      if (!role) throw Error('ASSESSMENT_ROLES_REQUIRED');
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
    { version: 8 },
    {
      $setOnInsert: { name: 'synthetic-private-communications', appliedAt: new Date() },
      $set: { checksum },
    },
    { upsert: true },
  );
}
export function communicationPrivileges(db) {
  return communicationCollections.map((collection) => ({
    resource: { db, collection },
    actions: ['supportMessages', 'noticeRecipients'].includes(collection)
      ? ['find', 'insert']
      : ['find', 'insert', 'update', 'remove'],
  }));
}
