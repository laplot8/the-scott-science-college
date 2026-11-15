import 'server-only';
import { randomUUID, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { database, write, change, reference, type Store, type Tx } from '../registry/store';
import { actor, authorize, idSchema, localDate } from '../identity/policy';
import {
  SCHOOL,
  type Context,
  type User,
  type RoleAssignment,
  type RoleDefinition,
  type Action,
  type Resource,
} from '../identity/types';
import { AppError } from '../http';
import { rateLimit } from '../platform';
import { assignmentContext } from '../assessments/service';
import { type RegistryRecord, type Enrollment } from '../registry/schema';
import type { TeachingAssignment } from '../scheduling/schema';
import {
  noticeInput,
  noticeEdit,
  versionInput,
  noticeReview,
  ticketInput,
  replyInput,
  triageInput,
  ticketTransition,
  bindingInput,
  transitions,
  type Notice,
  type Recipient,
  type Ticket,
  type Message,
  type HandlerBinding,
  type CommFile,
  type Notification,
  type DeliveryJob,
} from './schema';
export function conflict(message: string): never {
  throw new AppError('COMMUNICATION_CONFLICT', 409, message);
}
const absent = (): never => {
  throw new AppError('NOT_FOUND', 404, 'Private record unavailable.');
};
const has = (a: Awaited<ReturnType<typeof actor>>, action: Action) =>
  a.assignments.some((r) => r.grants.some((g) => g.action === action));
export async function activeAccounts(
  db: Store,
  tx?: Tx,
  userIds?: string[],
  roleIds?: Notice['audience']['roles'],
) {
  const definitions = await db
      .collection<RoleDefinition>('roles')
      .find({ enabled: true }, { session: tx })
      .toArray(),
    assignments = await db
      .collection<RoleAssignment>('roleAssignments')
      .find(
        {
          schoolId: SCHOOL,
          enabled: true,
          ...(userIds ? { userId: { $in: userIds } } : {}),
          roleId: {
            $in: definitions.filter((r) => !roleIds || roleIds.includes(r._id)).map((r) => r._id),
          },
          validFrom: { $lte: new Date() },
          validUntil: { $gt: new Date() },
        },
        { session: tx },
      )
      .limit(10001)
      .toArray();
  if (assignments.length > 10000) conflict('Local audience-role limit10000.');
  const users: User[] = [];
  const cursor = db
    .collection<User>('users')
    .find(
      { schoolId: SCHOOL, enabled: true, _id: { $in: assignments.map((a) => a.userId) } },
      { session: tx },
    )
    .sort({ _id: 1 })
    .batchSize(250);
  try {
    for await (const user of cursor) {
      users.push(user);
      if (users.length > 10000)
        conflict('Audience discovery exceeds the explicit10000-role/account bound.');
    }
  } finally {
    await cursor.close();
  }
  const rolesByUser = new Map<string, RoleAssignment[]>();
  for (const assignment of assignments)
    rolesByUser.set(assignment.userId, [...(rolesByUser.get(assignment.userId) ?? []), assignment]);
  return users.map((user) => ({ user, roles: rolesByUser.get(user._id) ?? [] }));
}
export async function authorResource(
  context: Context,
  audience: Notice['audience'],
  db: Store,
  tx?: Tx,
) {
  const who = await actor(context, db, tx);
  if (has(who, 'notice.manage')) {
    await authorize(context, 'notice.manage', { _id: SCHOOL, schoolId: SCHOOL }, { db, tx });
    return {
      who,
      action: 'notice.manage' as const,
      resource: { _id: SCHOOL, schoolId: SCHOOL } as Resource,
    };
  }
  if (!audience.assignmentId || !['Section', 'Subject', 'Individual'].includes(audience.kind))
    throw new AppError(
      'FORBIDDEN',
      403,
      'Teacher notice targets require an exact current teaching assignment.',
    );
  const c = await assignmentContext(db, audience.assignmentId, localDate(), tx);
  if (c.a.userId !== who.user._id) throw new AppError('FORBIDDEN', 403);
  if (
    (audience.kind === 'Section' && audience.referenceId !== c.a.sectionId) ||
    (audience.kind === 'Subject' &&
      (audience.referenceId !== c.a.subjectId || audience.sectionId !== c.a.sectionId)) ||
    audience.roles.some((r) => !['Student', 'Teacher'].includes(r))
  )
    throw new AppError('FORBIDDEN', 403);
  if (audience.kind === 'Individual') {
    if (audience.roles.some((r) => r !== 'Student'))
      throw new AppError(
        'FORBIDDEN',
        403,
        'Teacher individual notices require the Student audience.',
      );
    const p = await db.collection<RegistryRecord>('registryRecords').findOne(
      {
        schoolId: SCHOOL,
        active: true,
        'data.kind': 'Student',
        'data.userId': audience.referenceId,
      },
      { session: tx },
    );
    if (
      !p ||
      !(await db.collection<Enrollment>('enrollments').findOne(
        {
          schoolId: SCHOOL,
          studentId: p._id,
          sectionId: c.a.sectionId,
          start: { $lte: localDate() },
          end: { $gt: localDate() },
        },
        { session: tx },
      ))
    )
      throw new AppError('FORBIDDEN', 403);
  }
  await authorize(context, 'notice.write', c.resource, { db, tx });
  return { who, action: 'notice.write' as const, resource: c.resource };
}
async function validateAudience(db: Store, audience: Notice['audience'], tx?: Tx) {
  if (audience.kind === 'Grade') await reference(db, audience.referenceId!, 'Grade', tx);
  if (audience.kind === 'Section') await reference(db, audience.referenceId!, 'GradeSection', tx);
  if (audience.kind === 'Subject') {
    await reference(db, audience.referenceId!, 'Subject', tx);
    if (audience.sectionId) await reference(db, audience.sectionId, 'GradeSection', tx);
  }
  if (
    audience.kind === 'Individual' &&
    !(await activeAccounts(db, tx, [audience.referenceId!])).some(
      (a) => a.user._id === audience.referenceId,
    )
  )
    conflict('Individual target must be an enabled school account with a current role.');
}
export async function targets(db: Store, audience: Notice['audience'], tx?: Tx) {
  await validateAudience(db, audience, tx);
  const accounts = await activeAccounts(
      db,
      tx,
      audience.kind === 'Individual' ? [audience.referenceId!] : undefined,
      audience.roles,
    ),
    today = localDate();
  const bound = audience.assignmentId
    ? await assignmentContext(db, audience.assignmentId, today, tx)
    : undefined;
  const years = await db
    .collection<RegistryRecord>('registryRecords')
    .find(
      {
        schoolId: SCHOOL,
        active: true,
        'data.kind': 'AcademicYear',
        'data.state': 'Active',
        'data.start': { $lte: today },
        'data.end': { $gt: today },
      },
      { session: tx },
    )
    .toArray();
  let sections = await db
    .collection<RegistryRecord>('registryRecords')
    .find(
      {
        schoolId: SCHOOL,
        active: true,
        'data.kind': 'GradeSection',
        'data.yearId': { $in: years.map((y) => y._id) },
        ...(audience.kind === 'Grade' ? { 'data.gradeId': audience.referenceId } : {}),
        ...(audience.kind === 'Section' ? { _id: audience.referenceId } : {}),
        ...(audience.kind === 'Subject' && audience.sectionId ? { _id: audience.sectionId } : {}),
      },
      { session: tx },
    )
    .toArray();
  if (bound) sections = sections.filter((s) => s._id === bound.a.sectionId);
  if (audience.kind === 'Subject') {
    const offerings = await db
      .collection<RegistryRecord>('registryRecords')
      .find(
        {
          schoolId: SCHOOL,
          active: true,
          'data.kind': 'ClassSubjectOffering',
          'data.subjectId': audience.referenceId,
          'data.start': { $lte: today },
          'data.end': { $gt: today },
        },
        { session: tx },
      )
      .toArray();
    sections = sections.filter((s) =>
      offerings.some((o) => o.data.kind === 'ClassSubjectOffering' && o.data.sectionId === s._id),
    );
  }
  const people = await db
      .collection<RegistryRecord>('registryRecords')
      .find(
        {
          schoolId: SCHOOL,
          active: true,
          'data.kind': { $in: ['Student', 'Teacher', 'Staff'] },
          'data.userId': { $in: accounts.map((a) => a.user._id) },
        },
        { session: tx },
      )
      .toArray(),
    memberships = await db
      .collection<Enrollment>('enrollments')
      .find(
        {
          schoolId: SCHOOL,
          sectionId: { $in: sections.map((s) => s._id) },
          start: { $lte: today },
          end: { $gt: today },
        },
        { session: tx },
      )
      .toArray(),
    scopes = await db
      .collection<TeachingAssignment>('scopeAssignments')
      .find(
        {
          schoolId: SCHOOL,
          revoked: false,
          sectionId: { $in: sections.map((s) => s._id) },
          validFrom: { $lte: today },
          validUntil: { $gt: today },
          ...(audience.kind === 'Subject' ? { subjectId: audience.referenceId } : {}),
          ...(bound ? { subjectId: bound.a.subjectId } : {}),
        },
        { session: tx },
      )
      .toArray();
  return accounts
    .filter(
      (a) =>
        a.roles.some((r) =>
          r.grants.some(
            (g) =>
              g.action === 'notice.read' &&
              g.fields.includes('basic') &&
              ['own', 'office', 'school'].includes(g.scope),
          ),
        ) &&
        (audience.kind !== 'Individual' || a.user._id === audience.referenceId) &&
        a.roles.some((r) => {
          if (!audience.roles.includes(r.roleId)) return false;
          const profile = people.find(
            (p) => p.data.kind === r.roleId && 'userId' in p.data && p.data.userId === a.user._id,
          );
          if (r.roleId === 'Student')
            return !!profile && memberships.some((e) => e.studentId === profile._id);
          if (r.roleId === 'Teacher')
            return (
              !!profile &&
              (audience.kind === 'School' ||
                audience.kind === 'Individual' ||
                scopes.some((s) => s.userId === a.user._id && s.teacherId === profile._id))
            );
          if (r.roleId === 'Staff')
            return !!profile && ['School', 'Individual'].includes(audience.kind);
          return ['School', 'Individual'].includes(audience.kind);
        }),
    )
    .map((a) => a.user._id);
}
async function noticeRecord(db: Store, id: string, tx?: Tx) {
  idSchema.parse(id);
  const n = await db
    .collection<Notice>('erpNotices')
    .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
  if (!n) return absent();
  return n;
}
export async function noticeAccess(
  context: Context,
  id: string,
  db?: Store,
  tx?: Tx,
  edit = false,
) {
  const store = db ?? (await database()),
    n = await noticeRecord(store, id, tx),
    who = await actor(context, store, tx);
  if (n.authorId === who.user._id) {
    const r = await authorResource(context, n.audience, store, tx);
    if (edit && n.state !== 'Draft') conflict('Only Draft notices accept edits/files.');
    return { n, who, resource: { ...r.resource, _id: id }, action: r.action, author: true };
  }
  if (edit) return absent();
  if (n.state === 'InReview' && has(who, 'notice.review')) {
    await authorize(context, 'notice.review', { _id: id, schoolId: SCHOOL }, { db: store, tx });
    return {
      n,
      who,
      resource: { _id: id, schoolId: SCHOOL },
      action: 'notice.review' as const,
      author: false,
    };
  }
  const recipient = await store
    .collection<Recipient>('noticeRecipients')
    .findOne(
      { schoolId: SCHOOL, noticeId: id, noticeVersion: n.version, userId: who.user._id },
      { session: tx },
    );
  if (
    n.state !== 'Published' ||
    n.start > localDate() ||
    n.end <= localDate() ||
    !recipient ||
    !(await targets(store, n.audience, tx)).includes(who.user._id)
  )
    return absent();
  await authorize(
    context,
    'notice.read',
    { _id: id, schoolId: SCHOOL, ownerId: who.user._id },
    { db: store, tx },
  );
  return {
    n,
    who,
    resource: { _id: id, schoolId: SCHOOL, ownerId: who.user._id },
    action: 'notice.read' as const,
    author: false,
  };
}
async function enqueue(
  db: Store,
  tx: Tx,
  kind: DeliveryJob['kind'],
  resourceId: string,
  sourceVersion: number,
  recipients: string[],
) {
  const id = randomUUID(),
    j: DeliveryJob = {
      _id: id,
      id,
      schoolId: SCHOOL,
      version: 1,
      kind,
      resourceId,
      sourceVersion,
      recipients: [...new Set(recipients)],
      state: 'PendingInternal',
      attempt: 0,
      delivered: 0,
      skipped: 0,
      createdAt: new Date(),
      external: { email: 'BlockedConfiguration', whatsapp: 'BlockedConfiguration' },
    };
  await db.collection<DeliveryJob>('outboxEvents').insertOne(j, { session: tx });
  return id;
}
export async function createNotice(context: Context, raw: unknown, key: string) {
  const v = noticeInput.parse(raw),
    a = await actor(context);
  await rateLimit(`notice-create:${a.user._id}`, 20, 60);
  const before = await authorResource(context, v.audience, await database());
  return write(
    context,
    before.action,
    key,
    v,
    async (db, tx, by) => {
      await authorResource(context, v.audience, db, tx);
      await validateAudience(db, v.audience, tx);
      const n: Notice = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        version: 1,
        title: v.title,
        body: v.body,
        start: v.start,
        end: v.end,
        audience: v.audience,
        state: 'Draft',
        authorId: by,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      await db.collection<Notice>('erpNotices').insertOne(n, { session: tx });
      await change(db, tx, by, n._id, v.reason, null, n);
      return { id: n._id, version: 1 };
    },
    async (db, tx) => (await authorResource(context, v.audience, db, tx)).resource,
  );
}
export async function editNotice(context: Context, id: string, raw: unknown, key: string) {
  const v = noticeEdit.parse(raw),
    r = await noticeAccess(context, id, undefined, undefined, true);
  return write(
    context,
    r.action,
    key,
    { id, ...v },
    async (db, tx, by) => {
      const { n } = await noticeAccess(context, id, db, tx, true);
      if (n.version !== v.version) conflict('Notice revision changed.');
      await authorResource(context, v.audience, db, tx);
      await validateAudience(db, v.audience, tx);
      const next: Notice = {
        ...n,
        title: v.title,
        body: v.body,
        start: v.start,
        end: v.end,
        audience: v.audience,
        version: n.version + 1,
        updatedAt: new Date(),
      };
      await db
        .collection<Notice>('erpNotices')
        .replaceOne({ _id: id, version: v.version }, next, { session: tx });
      await change(db, tx, by, id, v.reason, n, next);
      return { id, version: next.version };
    },
    async (db, tx) => (await authorResource(context, v.audience, db, tx)).resource,
  );
}
export async function transitionNotice(
  context: Context,
  id: string,
  raw: unknown,
  key: string,
  archive = false,
) {
  const v = versionInput.parse(raw),
    r = await noticeAccess(context, id);
  return write(
    context,
    r.action,
    key,
    { id, ...v, archive },
    async (db, tx, by) => {
      const { n, author } = await noticeAccess(context, id, db, tx);
      if (!author || n.version !== v.version)
        conflict('Only the current author revision can transition.');
      if ((archive && n.state === 'Archived') || (!archive && n.state !== 'Draft'))
        conflict('Invalid notice transition.');
      if (
        !archive &&
        (await db.collection<CommFile>('communicationFiles').findOne(
          {
            schoolId: SCHOOL,
            parentKind: 'Notice',
            parentId: id,
            attached: true,
            state: { $ne: 'Clean' },
          },
          { session: tx },
        ))
      )
        conflict('Scan or unlink every quarantined/rejected attachment first.');
      const next: Notice = {
        ...n,
        state: archive ? 'Archived' : 'InReview',
        version: n.version + 1,
        updatedAt: new Date(),
      };
      await db
        .collection<Notice>('erpNotices')
        .replaceOne({ _id: id, version: v.version }, next, { session: tx });
      await change(db, tx, by, id, v.reason, n, next);
      return { id, version: next.version };
    },
    async (db, tx) =>
      (await authorResource(context, (await noticeRecord(db, id, tx)).audience, db, tx)).resource,
  );
}
export async function reviewNotice(context: Context, id: string, raw: unknown, key: string) {
  const v = noticeReview.parse(raw);
  return write(context, 'notice.review', key, { id, ...v }, async (db, tx, by) => {
    const n = await noticeRecord(db, id, tx);
    if (n.state !== 'InReview' || n.version !== v.version)
      conflict('Review the current InReview notice.');
    if (n.authorId === by) throw new AppError('SELF_REVIEW_DENIED', 403);
    await validateAuthor(db, n, tx);
    const next: Notice = {
      ...n,
      state: v.decision === 'Publish' ? 'Published' : 'Draft',
      version: n.version + 1,
      updatedAt: new Date(),
      ...(v.decision === 'Publish' ? { publishedAt: new Date(), reviewerId: by } : {}),
    };
    if (v.decision === 'Publish') {
      if (n.end <= localDate()) conflict('Notice has already expired.');
      if (
        await db
          .collection<CommFile>('communicationFiles')
          .findOne(
            { schoolId: SCHOOL, parentId: id, attached: true, state: { $ne: 'Clean' } },
            { session: tx },
          )
      )
        conflict('Attachment scan required.');
      const users = await targets(db, n.audience, tx);
      next.recipientCount = users.length;
      if (users.length)
        await db.collection<Recipient>('noticeRecipients').insertMany(
          users.map((userId) => ({
            _id: randomUUID(),
            schoolId: SCHOOL,
            noticeId: id,
            noticeVersion: next.version,
            userId,
          })),
          { session: tx },
        );
      await enqueue(db, tx, 'notice-notify', id, next.version, users);
    }
    await db
      .collection<Notice>('erpNotices')
      .replaceOne({ _id: id, version: v.version }, next, { session: tx });
    await change(db, tx, by, id, v.reason, n, next);
    return { id, version: next.version };
  });
}
export async function validateAuthor(db: Store, n: Notice, tx?: Tx) {
  const account = (await activeAccounts(db, tx, [n.authorId])).find(
    (a) => a.user._id === n.authorId,
  );
  if (!account) throw new AppError('AUTHOR_REVOKED', 403);
  if (
    account.roles.some((r) =>
      r.grants.some(
        (g) => g.action === 'notice.manage' && g.scope === 'school' && g.fields.includes('basic'),
      ),
    )
  )
    return;
  if (
    !n.audience.assignmentId ||
    !account.roles.some((r) =>
      r.grants.some(
        (g) => g.action === 'notice.write' && g.scope === 'assigned' && g.fields.includes('basic'),
      ),
    )
  )
    throw new AppError('AUTHOR_REVOKED', 403);
  const c = await assignmentContext(db, n.audience.assignmentId, localDate(), tx);
  if (
    c.a.userId !== n.authorId ||
    !['Section', 'Subject', 'Individual'].includes(n.audience.kind) ||
    n.audience.roles.some((r) => !['Teacher', 'Student'].includes(r))
  )
    throw new AppError('AUTHOR_REVOKED', 403);
  if (
    (n.audience.kind === 'Section' && n.audience.referenceId !== c.a.sectionId) ||
    (n.audience.kind === 'Subject' &&
      (n.audience.referenceId !== c.a.subjectId || n.audience.sectionId !== c.a.sectionId))
  )
    throw new AppError('AUTHOR_REVOKED', 403);
}
const sensitive = (category: Ticket['category']) => ['Academic', 'Payroll'].includes(category);
export async function handlerUsers(db: Store, tx?: Tx) {
  return (await activeAccounts(db, tx)).filter((a) =>
    a.roles.some((r) =>
      r.grants.some(
        (g) =>
          g.action === 'ticket.handle' &&
          g.fields.includes('support') &&
          ['office', 'school'].includes(g.scope),
      ),
    ),
  );
}
async function designated(db: Store, category: Ticket['category'], tx?: Tx) {
  if (category !== 'Academic' && category !== 'Payroll') return [];
  const bindings = await db
      .collection<HandlerBinding>('supportHandlers')
      .find({ schoolId: SCHOOL, category, active: true, syntheticOnly: true }, { session: tx })
      .toArray(),
    handlers = await handlerUsers(db, tx);
  return bindings.map((b) => b.userId).filter((id) => handlers.some((h) => h.user._id === id));
}
export async function ticketAccess(
  context: Context,
  id: string,
  db?: Store,
  tx?: Tx,
  participantOnly = false,
) {
  idSchema.parse(id);
  const store = db ?? (await database()),
    t = await store
      .collection<Ticket>('supportTickets')
      .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
  if (!t) return absent();
  const who = await actor(context, store, tx),
    reporter = t.reporterId === who.user._id,
    handler =
      t.assigneeIds.includes(who.user._id) &&
      has(who, 'ticket.handle') &&
      (!sensitive(t.category) || (await designated(store, t.category, tx)).includes(who.user._id)),
    triager = !sensitive(t.category) && has(who, 'ticket.triage');
  if (!reporter && !handler && (!triager || participantOnly)) return absent();
  const participants = [t.reporterId, ...(handler ? [who.user._id] : [])],
    resource: Resource = {
      _id: id,
      schoolId: SCHOOL,
      ownerId: t.reporterId,
      classification: reporter || handler ? 'support' : 'basic',
      participants,
    };
  const action: Action = reporter ? 'ticket.read' : handler ? 'ticket.handle' : 'ticket.triage';
  await authorize(context, action, resource, { db: store, tx });
  return { t, who, resource, action, reporter, handler, triager, participant: reporter || handler };
}
export async function createTicket(context: Context, raw: unknown, key: string) {
  const v = ticketInput.parse(raw),
    who = await actor(context);
  await rateLimit(`ticket-create:${who.user._id}`, 10, 60);
  if (
    v.category === 'Payroll' &&
    !who.assignments.some((r) => ['Teacher', 'Staff', 'Clerk', 'Principal'].includes(r.roleId))
  )
    throw new AppError('FORBIDDEN', 403);
  return write(
    context,
    'ticket.create',
    key,
    v,
    async (db, tx, by) => {
      const assigneeIds = sensitive(v.category)
          ? (await designated(db, v.category, tx)).filter((id) => id !== by)
          : [],
        t: Ticket = {
          _id: randomUUID(),
          schoolId: SCHOOL,
          version: 1,
          reference: `ERP-${randomBytes(6).toString('hex').toUpperCase()}`,
          category: v.category,
          title: v.title,
          body: v.body,
          reporterId: by,
          assigneeIds,
          state: 'Open',
          routing: sensitive(v.category)
            ? assigneeIds.length
              ? 'Assigned'
              : 'PolicyPending'
            : 'NeedsTriage',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      await db.collection<Ticket>('supportTickets').insertOne(t, { session: tx });
      await change(db, tx, by, t._id, 'Create synthetic private support case', null, t);
      await enqueue(db, tx, 'ticket-notify', t._id, 1, assigneeIds);
      return { id: t._id, version: 1, reference: t.reference };
    },
    async (db, tx) => {
      const a = await actor(context, db, tx);
      return {
        _id: SCHOOL,
        schoolId: SCHOOL,
        ownerId: a.user._id,
        classification: 'support',
        participants: [a.user._id],
      };
    },
  );
}
export async function triageTicket(context: Context, id: string, raw: unknown, key: string) {
  const v = triageInput.parse(raw);
  return write(context, 'ticket.triage', key, { id, ...v }, async (db, tx, by) => {
    const { t } = await ticketAccess(context, id, db, tx);
    if (sensitive(t.category) || t.state === 'Closed' || t.version !== v.version)
      conflict('Only a current general/technical case can be triaged.');
    if (
      v.assigneeId === t.reporterId ||
      !(await handlerUsers(db, tx)).some((h) => h.user._id === v.assigneeId)
    )
      conflict('Choose a different authorized handler.');
    const next: Ticket = {
      ...t,
      version: t.version + 1,
      assigneeIds: [v.assigneeId],
      routing: 'Assigned',
      updatedAt: new Date(),
    };
    await db
      .collection<Ticket>('supportTickets')
      .replaceOne({ _id: id, version: v.version }, next, { session: tx });
    await change(db, tx, by, id, v.reason, t, next);
    await enqueue(
      db,
      tx,
      'ticket-notify',
      id,
      next.version,
      [v.assigneeId, t.reporterId].filter((u) => u !== by),
    );
    return { id, version: next.version };
  });
}
export async function routeTicket(context: Context, id: string, raw: unknown, key: string) {
  const v = versionInput.parse(raw);
  return write(
    context,
    'ticket.reply',
    key,
    { id, ...v, action: 'Route' },
    async (db, tx, by) => {
      const r = await ticketAccess(context, id, db, tx, true),
        t = r.t;
      if (!r.reporter || !sensitive(t.category) || t.state === 'Closed' || t.version !== v.version)
        conflict('Only the reporter can request designated routing of an open private case.');
      const assigneeIds = (await designated(db, t.category, tx)).filter((u) => u !== t.reporterId),
        next: Ticket = {
          ...t,
          assigneeIds,
          routing: assigneeIds.length ? 'Assigned' : 'PolicyPending',
          version: t.version + 1,
          updatedAt: new Date(),
        };
      await db
        .collection<Ticket>('supportTickets')
        .replaceOne({ _id: id, version: v.version }, next, { session: tx });
      await change(db, tx, by, id, v.reason, t, next);
      await enqueue(db, tx, 'ticket-notify', id, next.version, assigneeIds);
      return { id, version: next.version };
    },
    async (db, tx) => (await ticketAccess(context, id, db, tx, true)).resource,
  );
}
export async function replyTicket(context: Context, id: string, raw: unknown, key: string) {
  const v = replyInput.parse(raw);
  const r = await ticketAccess(context, id, undefined, undefined, true);
  return write(
    context,
    r.handler ? 'ticket.handle' : 'ticket.reply',
    key,
    { id, ...v },
    async (db, tx, by) => {
      const r = await ticketAccess(context, id, db, tx, true),
        t = r.t;
      if (
        t.version !== v.version ||
        t.state === 'Closed' ||
        (v.visibility === 'Internal' && !r.handler)
      )
        conflict('Reply state/version/visibility is not permitted.');
      const m: Message = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        ticketId: id,
        authorId: by,
        visibility: v.visibility,
        text: v.text,
        createdAt: new Date(),
      };
      await db.collection<Message>('supportMessages').insertOne(m, { session: tx });
      await db
        .collection<Ticket>('supportTickets')
        .updateOne(
          { _id: id, version: v.version },
          { $inc: { version: 1 }, $set: { updatedAt: new Date() } },
          { session: tx },
        );
      await change(db, tx, by, id, 'Append private support thread update', null, m);
      await enqueue(
        db,
        tx,
        'ticket-notify',
        id,
        t.version + 1,
        (v.visibility === 'Internal' ? t.assigneeIds : [t.reporterId, ...t.assigneeIds]).filter(
          (u) => u !== by,
        ),
      );
      return { id, version: t.version + 1 };
    },
    async (db, tx) => (await ticketAccess(context, id, db, tx, true)).resource,
  );
}
export async function transitionTicket(context: Context, id: string, raw: unknown, key: string) {
  const v = ticketTransition.parse(raw),
    r = await ticketAccess(context, id, undefined, undefined, true);
  return write(
    context,
    r.handler ? 'ticket.handle' : 'ticket.reply',
    key,
    { id, ...v },
    async (db, tx, by) => {
      const r = await ticketAccess(context, id, db, tx, true),
        t = r.t;
      if (
        t.version !== v.version ||
        !transitions[t.state].includes(v.state) ||
        (!r.handler &&
          !(r.reporter && t.state === 'Resolved' && ['Closed', 'InProgress'].includes(v.state)))
      )
        conflict('Support transition is not permitted.');
      const next: Ticket = { ...t, state: v.state, version: t.version + 1, updatedAt: new Date() };
      await db
        .collection<Ticket>('supportTickets')
        .replaceOne({ _id: id, version: v.version }, next, { session: tx });
      await change(db, tx, by, id, v.reason, t, next);
      await enqueue(
        db,
        tx,
        'ticket-notify',
        id,
        next.version,
        [t.reporterId, ...t.assigneeIds].filter((u) => u !== by),
      );
      return { id, version: next.version };
    },
    async (db, tx) => (await ticketAccess(context, id, db, tx, true)).resource,
  );
}
export async function bindHandler(context: Context, raw: unknown, key: string) {
  const v = bindingInput.parse(raw);
  return write(context, 'ticket.configure', key, v, async (db, tx, by) => {
    if (!(await handlerUsers(db, tx)).some((h) => h.user._id === v.userId))
      conflict('Choose an active explicitly authorized support handler.');
    const row: HandlerBinding = {
      _id: randomUUID(),
      schoolId: SCHOOL,
      version: 1,
      category: v.category,
      userId: v.userId,
      active: true,
      syntheticOnly: true,
      createdAt: new Date(),
    };
    await db.collection<HandlerBinding>('supportHandlers').insertOne(row, { session: tx });
    await change(db, tx, by, row._id, v.reason, null, row);
    return { id: row._id, version: 1 };
  });
}
export async function revokeHandler(context: Context, id: string, raw: unknown, key: string) {
  idSchema.parse(id);
  const v = versionInput.parse(raw);
  return write(context, 'ticket.configure', key, { id, ...v }, async (db, tx, by) => {
    const b = await db
      .collection<HandlerBinding>('supportHandlers')
      .findOne({ _id: id, schoolId: SCHOOL, active: true }, { session: tx });
    if (!b || b.version !== v.version) conflict('Binding changed.');
    await db
      .collection<HandlerBinding>('supportHandlers')
      .updateOne(
        { _id: id, version: v.version },
        { $set: { active: false }, $inc: { version: 1 } },
        { session: tx },
      );
    await change(db, tx, by, id, v.reason, b, { ...b, active: false, version: b.version + 1 });
    return { id, version: b.version + 1 };
  });
}
export async function fileParent(
  context: Context,
  kind: 'Notice' | 'Ticket',
  id: string,
  db: Store,
  tx?: Tx,
  mutate = false,
  visibility: 'Public' | 'Internal' = 'Public',
) {
  if (kind === 'Notice') {
    if (visibility !== 'Public') conflict('Notice attachments use the notice audience.');
    const r = await noticeAccess(context, id, db, tx, mutate);
    return { resource: r.resource, action: r.action, actorId: r.who.user._id };
  }
  const r = await ticketAccess(context, id, db, tx, true);
  if (visibility === 'Internal' && !r.handler) return absent();
  if (mutate && r.t.state === 'Closed')
    conflict('Closed tickets retain files but accept no mutation.');
  return {
    resource: r.resource,
    action: r.handler ? ('ticket.handle' as const) : ('ticket.reply' as const),
    actorId: r.who.user._id,
  };
}
export async function noticeDto(context: Context, id: string) {
  const db = await database(),
    r = await noticeAccess(context, id, db);
  return {
    ...r.n,
    authorId: undefined,
    reviewerId: undefined,
    audience: r.author || r.n.state === 'InReview' ? r.n.audience : undefined,
    createdAt: r.n.createdAt.toISOString(),
    updatedAt: r.n.updatedAt.toISOString(),
    publishedAt: r.n.publishedAt?.toISOString(),
    canEdit: r.author && r.n.state === 'Draft',
    canTransition: r.author && r.n.state !== 'Archived',
    canReview: !r.author && r.n.state === 'InReview',
    files: await fileDtos(db, id),
  };
}
async function fileDtos(db: Store, parentId: string, internal = true) {
  const files = await db
    .collection<CommFile>('communicationFiles')
    .find({
      schoolId: SCHOOL,
      parentId,
      attached: true,
      ...(!internal ? { visibility: 'Public' as const } : {}),
    })
    .limit(50)
    .toArray();
  return files.map((f) => ({
    id: f._id,
    version: f.version,
    name: f.name,
    bytes: f.bytes,
    visibility: f.visibility,
    state: f.state,
    scan: f.scan,
    ownerId: f.ownerId,
  }));
}
export async function ticketDto(
  context: Context,
  id: string,
  routingHandlers?: Record<Ticket['category'], string[]>,
) {
  const db = await database(),
    r = await ticketAccess(context, id, db),
    messages = await db
      .collection<Message>('supportMessages')
      .find({
        schoolId: SCHOOL,
        ticketId: id,
        ...(!r.handler ? { visibility: 'Public' as const } : {}),
      })
      .sort({ createdAt: 1 })
      .limit(201)
      .toArray();
  if (messages.length > 200) conflict('Local thread limit200.');
  const liveHandlers =
    routingHandlers?.[r.t.category] ??
    (sensitive(r.t.category)
      ? await designated(db, r.t.category)
      : (await handlerUsers(db)).map((h) => h.user._id));
  const routing: Ticket['routing'] = r.t.assigneeIds.some((id) => liveHandlers.includes(id))
    ? 'Assigned'
    : sensitive(r.t.category)
      ? 'PolicyPending'
      : 'NeedsTriage';
  return {
    ...r.t,
    routing,
    reporterId: undefined,
    assigneeIds: undefined,
    createdAt: r.t.createdAt.toISOString(),
    updatedAt: r.t.updatedAt.toISOString(),
    reporter: r.reporter,
    handler: r.handler,
    canTriage: r.triager && !sensitive(r.t.category),
    participant: r.participant,
    messages: messages.map((m) => ({
      id: m._id,
      text: m.text,
      visibility: m.visibility,
      author:
        m.authorId === r.who.user._id
          ? 'You'
          : m.authorId === r.t.reporterId
            ? 'Reporter'
            : 'Assigned handler',
      createdAt: m.createdAt.toISOString(),
    })),
    files: r.participant ? await fileDtos(db, id, r.handler) : [],
  };
}
export async function communicationCounts(context: Context) {
  const db = await database(),
    who = await actor(context, db),
    resource = { _id: SCHOOL, schoolId: SCHOOL, ownerId: who.user._id };
  await authorize(context, 'notice.read', resource, { db });
  const recipients = await db
    .collection<Recipient>('noticeRecipients')
    .distinct('noticeId', { schoolId: SCHOOL, userId: who.user._id });
  const notices = await db
    .collection<Notice>('erpNotices')
    .find({
      schoolId: SCHOOL,
      $or: [
        { authorId: who.user._id },
        ...(has(who, 'notice.review') ? [{ state: 'InReview' as const }] : []),
        {
          state: 'Published',
          _id: { $in: recipients },
          start: { $lte: localDate() },
          end: { $gt: localDate() },
        },
      ],
    })
    .project<{ _id: string }>({ _id: 1 })
    .limit(501)
    .toArray();
  if (notices.length > 500) conflict('Local notice count scope limit500.');
  let noticeTotal = 0;
  for (const n of notices) {
    try {
      await noticeAccess(context, n._id, db);
      noticeTotal++;
    } catch (e) {
      if (!(e instanceof AppError && [403, 404, 409].includes(e.status))) throw e;
    }
  }
  // Generic triage counts have an explicit school/office basic-field grant and a fixed
  // non-sensitive category predicate. No ticket bodies, identities, threads or files are read.
  const wideTriage = who.assignments.some((r) =>
    r.grants.some(
      (g) =>
        g.action === 'ticket.triage' &&
        ['school', 'office'].includes(g.scope) &&
        g.fields.includes('basic'),
    ),
  );
  let ticketTotal = 0;
  if (wideTriage) {
    await authorize(context, 'ticket.triage', { _id: SCHOOL, schoolId: SCHOOL }, { db });
    ticketTotal = await db.collection<Ticket>('supportTickets').countDocuments({
      schoolId: SCHOOL,
      category: { $in: ['General', 'Technical'] },
      reporterId: { $ne: who.user._id },
      assigneeIds: { $ne: who.user._id },
    });
  }
  const ownCases = await db
    .collection<Ticket>('supportTickets')
    .find({ schoolId: SCHOOL, $or: [{ reporterId: who.user._id }, { assigneeIds: who.user._id }] })
    .project<{ _id: string }>({ _id: 1 })
    .limit(10001)
    .toArray();
  if (ownCases.length > 10000)
    conflict('Narrow participant support history before exceeding10000 sources.');
  for (const t of ownCases) {
    try {
      await ticketAccess(context, t._id, db);
      ticketTotal++;
    } catch (e) {
      if (!(e instanceof AppError && [403, 404].includes(e.status))) throw e;
    }
  }
  if (wideTriage)
    await authorize(context, 'ticket.triage', { _id: SCHOOL, schoolId: SCHOOL }, { db });
  await authorize(context, 'notice.read', resource, { db });
  const current = await actor(context, db);
  if (JSON.stringify(current.assignments) !== JSON.stringify(who.assignments))
    throw new AppError('AUTHORIZATION_CHANGED', 409);
  return { noticeTotal, ticketTotal };
}
export async function communicationView(context: Context, focus?: string, raw: unknown = {}) {
  const { ticketPage } = z
    .object({ ticketPage: z.coerce.number().int().min(1).max(10000).default(1) })
    .strict()
    .parse(raw);
  const db = await database(),
    who = await actor(context, db);
  await authorize(
    context,
    'notice.read',
    { _id: SCHOOL, schoolId: SCHOOL, ownerId: who.user._id },
    { db },
  );
  if (focus) idSchema.parse(focus);
  const notices = [];
  const recipientNoticeIds = await db
    .collection<Recipient>('noticeRecipients')
    .distinct('noticeId', { schoolId: SCHOOL, userId: who.user._id });
  const candidates = await db
    .collection<Notice>('erpNotices')
    .find({
      schoolId: SCHOOL,
      $or: [
        { authorId: who.user._id },
        ...(has(who, 'notice.review') ? [{ state: 'InReview' as const }] : []),
        {
          state: 'Published' as const,
          _id: { $in: recipientNoticeIds },
          start: { $lte: localDate() },
          end: { $gt: localDate() },
        },
      ],
    })
    .sort({ updatedAt: -1 })
    .limit(501)
    .toArray();
  if (candidates.length > 500) conflict('Local notice limit500.');
  for (const n of candidates)
    try {
      notices.push(await noticeDto(context, n._id));
    } catch (e) {
      if (!(e instanceof AppError && [403, 404, 409].includes(e.status))) throw e;
    }
  const tickets = [];
  type CaseReference = Pick<
    Ticket,
    '_id' | 'reporterId' | 'assigneeIds' | 'category' | 'updatedAt'
  >;
  const wideTriage = who.assignments.some((r) =>
    r.grants.some(
      (g) =>
        g.action === 'ticket.triage' &&
        ['school', 'office'].includes(g.scope) &&
        g.fields.includes('basic'),
    ),
  );
  if (wideTriage)
    await authorize(context, 'ticket.triage', { _id: SCHOOL, schoolId: SCHOOL }, { db });
  const cases = await db
    .collection<Ticket>('supportTickets')
    .find({
      schoolId: SCHOOL,
      $or: [
        { reporterId: who.user._id },
        { assigneeIds: who.user._id },
        ...(has(who, 'ticket.triage')
          ? [{ category: { $in: ['General', 'Technical'] as const } }]
          : []),
      ],
    })
    .project<CaseReference>({ _id: 1, reporterId: 1, assigneeIds: 1, category: 1, updatedAt: 1 })
    .sort({ updatedAt: -1, _id: 1 })
    .limit(10001)
    .toArray();
  if (cases.length > 10000)
    conflict('Narrow support history before exceeding the local 10000-source authorization scan.');
  const permittedCases: CaseReference[] = [];
  for (const t of cases) {
    if (
      wideTriage &&
      !sensitive(t.category) &&
      t.reporterId !== who.user._id &&
      !t.assigneeIds.includes(who.user._id)
    ) {
      permittedCases.push(t);
      continue;
    }
    try {
      await ticketAccess(context, t._id, db);
      permittedCases.push(t);
    } catch (e) {
      if (!(e instanceof AppError && [403, 404].includes(e.status))) throw e;
    }
  }
  const generalHandlers = cases.length ? (await handlerUsers(db)).map((h) => h.user._id) : [];
  // Request-local routing display cache never authorizes a record: ticketAccess
  // still rechecks current actor, grants and participation for every DTO.
  const routingHandlers: Record<Ticket['category'], string[]> = {
    General: generalHandlers,
    Technical: generalHandlers,
    Academic: cases.some((t) => t.category === 'Academic') ? await designated(db, 'Academic') : [],
    Payroll: cases.some((t) => t.category === 'Payroll') ? await designated(db, 'Payroll') : [],
  };
  const pageCases = permittedCases.slice((ticketPage - 1) * 50, ticketPage * 50);
  const focused = focus && permittedCases.find((t) => t._id === focus);
  if (focused && !pageCases.some((t) => t._id === focus)) pageCases.push(focused);
  for (const t of pageCases)
    try {
      tickets.push(await ticketDto(context, t._id, routingHandlers));
    } catch (e) {
      if (!(e instanceof AppError && [403, 404].includes(e.status))) throw e;
    }
  if (focus && !notices.some((n) => n._id === focus) && !tickets.some((t) => t._id === focus))
    return absent();
  if (wideTriage)
    await authorize(context, 'ticket.triage', { _id: SCHOOL, schoolId: SCHOOL }, { db });
  await authorize(
    context,
    'notice.read',
    { _id: SCHOOL, schoolId: SCHOOL, ownerId: who.user._id },
    { db },
  );
  const assignments = [];
  if (has(who, 'notice.write'))
    for (const a of await db
      .collection<TeachingAssignment>('scopeAssignments')
      .find({
        schoolId: SCHOOL,
        userId: who.user._id,
        revoked: false,
        validFrom: { $lte: localDate() },
        validUntil: { $gt: localDate() },
      })
      .limit(100)
      .toArray())
      try {
        const c = await assignmentContext(db, a._id, localDate());
        assignments.push({
          id: a._id,
          sectionId: a.sectionId,
          subjectId: a.subjectId,
          label: `${c.section.data.name} · ${(await reference(db, a.subjectId, 'Subject')).data.name}`,
        });
      } catch (e) {
        if (!(e instanceof AppError && [403, 409].includes(e.status))) throw e;
      }
  const manager = has(who, 'notice.manage'),
    handlers =
      has(who, 'ticket.triage') || has(who, 'ticket.configure') ? await handlerUsers(db) : [],
    accounts = manager ? await activeAccounts(db) : [],
    references = manager
      ? await db
          .collection<RegistryRecord>('registryRecords')
          .find({
            schoolId: SCHOOL,
            active: true,
            'data.kind': { $in: ['Grade', 'GradeSection', 'Subject'] },
          })
          .limit(300)
          .toArray()
      : [];
  const ownMemberships = assignments.length
    ? await db
        .collection<Enrollment>('enrollments')
        .find({
          schoolId: SCHOOL,
          sectionId: { $in: assignments.map((a) => a.sectionId) },
          start: { $lte: localDate() },
          end: { $gt: localDate() },
        })
        .toArray()
    : [];
  const individuals = ownMemberships.length
    ? await db
        .collection<RegistryRecord>('registryRecords')
        .find({
          schoolId: SCHOOL,
          active: true,
          'data.kind': 'Student',
          _id: { $in: ownMemberships.map((e) => e.studentId) },
        })
        .toArray()
    : [];
  const bindings = has(who, 'ticket.configure')
      ? await db
          .collection<HandlerBinding>('supportHandlers')
          .find({ schoolId: SCHOOL, active: true })
          .limit(100)
          .toArray()
      : [],
    jobs = has(who, 'communication.dispatch')
      ? await db
          .collection<DeliveryJob>('outboxEvents')
          .find({ schoolId: SCHOOL, kind: { $in: ['notice-notify', 'ticket-notify'] } })
          .sort({ createdAt: -1 })
          .limit(100)
          .toArray()
      : [];
  return {
    notices,
    tickets,
    ticketPage,
    ticketTotal: permittedCases.length,
    ticketHasNext: ticketPage * 50 < permittedCases.length,
    assignments,
    individuals: individuals.flatMap((p) =>
      p.data.kind === 'Student' && p.data.userId
        ? [{ id: p.data.userId, name: `${p.data.code} · ${p.data.name}` }]
        : [],
    ),
    accounts: accounts.map((a) => ({ id: a.user._id, name: a.user.displayName })),
    references: references.map((r) => ({ id: r._id, kind: r.data.kind, name: r.data.name })),
    handlers: handlers.map((h) => ({ id: h.user._id, name: h.user.displayName })),
    bindings: bindings.map((b) => ({
      id: b._id,
      version: b.version,
      category: b.category,
      userId: b.userId,
    })),
    jobs: jobs.map((j) => ({
      id: j.id,
      version: j.version,
      kind: j.kind,
      state: j.state,
      attempt: j.attempt,
      delivered: j.delivered,
      skipped: j.skipped,
      lastErrorCode: j.lastErrorCode,
      external: j.external,
    })),
    today: localDate(),
  };
}
export async function inbox(context: Context) {
  const db = await database(),
    who = await actor(context, db);
  await authorize(
    context,
    'notification.manage',
    { _id: SCHOOL, schoolId: SCHOOL, ownerId: who.user._id },
    { db },
  );
  const rows = await db
      .collection<Notification>('erpNotifications')
      .find({ schoolId: SCHOOL, recipientId: who.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .toArray(),
    unread = await db
      .collection<Notification>('erpNotifications')
      .countDocuments({ schoolId: SCHOOL, recipientId: who.user._id, readAt: { $exists: false } });
  const notifications = [];
  for (const n of rows) {
    let title = 'Private record no longer available',
      href: string | null = null;
    try {
      if (n.kind === 'Notice') {
        const r = await noticeAccess(context, n.resourceId, db);
        title = r.n.title;
      } else if (n.kind === 'Ticket') {
        const r = await ticketAccess(context, n.resourceId, db, undefined, true);
        title = r.t.reference + ' · ' + r.t.title;
      } else {
        const replacement = await db
          .collection<{
            _id: string;
            schoolId: string;
            ownerId: string;
            state: string;
            date: string;
          }>('extraLectureAssignments')
          .findOne({
            _id: n.resourceId,
            schoolId: SCHOOL,
            ownerId: who.user._id,
            state: { $ne: 'Cancelled' },
          });
        if (!replacement) throw new AppError('NOT_FOUND', 404);
        await authorize(
          context,
          'replacement.read',
          { _id: replacement._id, schoolId: SCHOOL, ownerId: replacement.ownerId },
          { db },
        );
        title = `Replacement teaching · ${replacement.date}`;
      }
      href =
        n.kind === 'Replacement'
          ? `/payroll#replacement-${n.resourceId}`
          : `/communications?record=${n.resourceId}`;
    } catch (e) {
      if (!(e instanceof AppError && [403, 404, 409].includes(e.status))) throw e;
    }
    notifications.push({
      id: n._id,
      version: n.version,
      title,
      href,
      createdAt: n.createdAt.toISOString(),
      readAt: n.readAt?.toISOString(),
    });
  }
  return { unread, notifications };
}
export async function markRead(context: Context, id: string, key: string) {
  idSchema.parse(id);
  return write(
    context,
    'notification.manage',
    key,
    { id },
    async (db, tx, by) => {
      const n = await db
        .collection<Notification>('erpNotifications')
        .findOne({ _id: id, schoolId: SCHOOL, recipientId: by }, { session: tx });
      if (!n) return absent();
      if (n.readAt) return { id, version: n.version };
      await db
        .collection<Notification>('erpNotifications')
        .updateOne(
          { _id: id, recipientId: by },
          { $set: { readAt: new Date() }, $inc: { version: 1 } },
          { session: tx },
        );
      return { id, version: n.version + 1 };
    },
    async (db, tx) => {
      const who = await actor(context, db, tx);
      return { _id: id, schoolId: SCHOOL, ownerId: who.user._id };
    },
  );
}
