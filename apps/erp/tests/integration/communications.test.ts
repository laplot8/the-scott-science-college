import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { communicationCounts } from '@/server/communications/service';
import { NextRequest } from 'next/server';
import { GET, POST } from '@/app/api/communications/[...segments]/route';
import { database, connection } from '@/server/db';
import { login, csrf } from '@/server/identity/auth';
import { actor, localDate } from '@/server/identity/policy';
import { cookieName } from '@/server/identity/cookies';
import {
  createNotice,
  editNotice,
  transitionNotice,
  reviewNotice,
  noticeDto,
  targets,
  createTicket,
  ticketDto,
  triageTicket,
  routeTicket,
  replyTicket,
  transitionTicket,
  bindHandler,
  revokeHandler,
  communicationView,
  inbox,
  markRead,
  activeAccounts,
} from '@/server/communications/service';
import { dispatchJob, internalAdapter } from '@/server/communications/delivery';
import { uploadFile, scanFile, downloadFile } from '@/server/communications/files';
import { localTextScanner } from '@/server/learning/files';
import { addDays } from '@/server/scheduling/schema';
import { createRecord, enroll, transitionEnrollment } from '@/server/registry/service';
import type { Enrollment } from '@/server/registry/schema';
import type { Notice, DeliveryJob, Message, Recipient } from '@/server/communications/schema';
import { signedIdentity, makeIdentity, guardTestDatabase } from '../fixtures';
import { attendanceFixture } from '../attendance-fixtures';
type Signed = Pick<Awaited<ReturnType<typeof signedIdentity>>, 'context' | 'token'>;
let admin: Signed,
  reviewer: Signed,
  clerk: Signed,
  teacher: Signed,
  student: Signed,
  other: Signed,
  outsider: Signed,
  f: Awaited<ReturnType<typeof attendanceFixture>>,
  notice: string,
  file: string,
  job: string,
  ticket: string,
  privateCase: string,
  binding: string,
  internalFile: string,
  reportFile: string;
const key = () => randomUUID(),
  reason = 'Synthetic communication integration';
it('discovers all retained enabled role-bearing accounts in batches and scopes direct lookups to the requested identity', async () => {
  const db = await database(),
    accounts = await activeAccounts(db),
    who = await actor(admin.context),
    own = await activeAccounts(db, undefined, [who.user._id]);
  expect(own.map((a) => a.user._id)).toEqual([who.user._id]);
  expect(new Set(accounts.map((a) => a.user._id)).size).toBe(accounts.length);
  expect(accounts.some((a) => a.user._id === who.user._id)).toBe(true);
  const expected = await db.collection<{ _id: string; enabled: boolean }>('users').countDocuments({
    schoolId: 'scott-local-demo',
    enabled: true,
    _id: {
      $in: await db.collection('roleAssignments').distinct('userId', {
        schoolId: 'scott-local-demo',
        enabled: true,
        validFrom: { $lte: new Date() },
        validUntil: { $gt: new Date() },
      }),
    },
  });
  expect(accounts.length).toBe(expected);
});
const input = () => ({
  title: `Synthetic private notice ${f.prefix}`,
  body: 'Synthetic assigned subject notice content',
  start: localDate(),
  end: addDays(localDate(), 5),
  audience: {
    kind: 'Subject',
    referenceId: f.subjectId,
    sectionId: f.sectionB,
    assignmentId: f.assignmentB,
    roles: ['Student'],
  },
  reason,
});
beforeAll(async () => {
  await guardTestDatabase();
  admin = await signedIdentity('Principal');
  reviewer = await signedIdentity('Principal');
  clerk = await signedIdentity('Clerk');
  f = await attendanceFixture(admin.context);
  teacher = await login(f.attendanceTeacher.email, f.attendanceTeacher.password, key());
  const db = await database(),
    pw = (await makeIdentity('Student')).password,
    a = await db.collection<{ _id: string; email: string }>('users').findOne({ _id: f.aUser }),
    b = await db.collection<{ _id: string; email: string }>('users').findOne({ _id: f.bUser });
  student = await login(a!.email, pw, key());
  other = await login(b!.email, pw, key());
  outsider = await signedIdentity('Student');
  const who = await actor(outsider.context),
    person = await createRecord(
      admin.context,
      {
        data: {
          kind: 'Student',
          source: 'SyntheticLocal',
          code: `DEMO-COMM-CROSS-${f.prefix}`,
          name: 'Synthetic Other Communication Student',
          userId: who.user._id,
        },
        reason,
      },
      key(),
    );
  await enroll(
    admin.context,
    { studentId: person.id, sectionId: f.sectionA, start: '2026-01-01', end: '2027-01-01', reason },
    key(),
  );
});
afterAll(async () => {
  vi.restoreAllMocks();
  await (await connection()).close();
});
async function api(
  path: string,
  s: Signed,
  body?: unknown,
  headers: Record<string, string> = {},
  bytes?: Buffer,
) {
  const method = body === undefined && !bytes ? 'GET' : 'POST';
  return (method === 'GET' ? GET : POST)(
    new NextRequest(`https://127.0.0.2:3443/api/communications/${path}`, {
      method,
      headers: {
        cookie: `${cookieName()}=${s.token}`,
        origin: 'https://127.0.0.2:3443',
        'content-type': 'application/json',
        'x-csrf-token': csrf(s.context),
        'idempotency-key': key(),
        ...headers,
      },
      ...(method === 'POST' ? { body: bytes ? new Uint8Array(bytes) : JSON.stringify(body) } : {}),
    }),
    { params: Promise.resolve({ segments: path.split('?')[0].split('/') }) },
  );
}
async function noticeJob(id: string) {
  const j = await (
    await database()
  )
    .collection<DeliveryJob>('outboxEvents')
    .findOne({ kind: 'notice-notify', resourceId: id });
  if (!j) throw Error('Missing internal job');
  return j.id;
}
it('Teacher audience cannot escape own section/subject, draft creates no recipients or notifications', async () => {
  for (const audience of [
    { kind: 'School', roles: ['Student'] },
    { kind: 'Grade', referenceId: f.gradeId, roles: ['Student'] },
    { ...input().audience, sectionId: f.sectionA },
  ])
    await expect(
      createNotice(teacher.context, { ...input(), audience }, key()),
    ).rejects.toMatchObject({ status: 403 });
  await expect(createNotice(student.context, input(), key())).rejects.toMatchObject({
    status: 403,
  });
  const k = key(),
    v = input();
  const [a, b] = await Promise.all([
    createNotice(teacher.context, v, k),
    createNotice(teacher.context, v, k),
  ]);
  expect(a).toEqual(b);
  notice = a.id;
  expect((await api(`notices/${notice}`, student)).status).toBe(404);
  expect(
    await (
      await database()
    )
      .collection('outboxEvents')
      .countDocuments({ kind: 'notice-notify', resourceId: notice }),
  ).toBe(0);
});
it('notice attachments quarantine then fail-closed scan/retry; review is independent', async () => {
  const u = await uploadFile(
    teacher.context,
    'Notice',
    notice,
    'Public',
    'notice.txt',
    'text/plain',
    Buffer.from('Synthetic private notice attachment'),
    key(),
  );
  file = u.id;
  await expect(
    transitionNotice(teacher.context, notice, { version: 1, reason }, key()),
  ).rejects.toMatchObject({ status: 409 });
  await expect(downloadFile(student.context, file)).rejects.toMatchObject({ status: 404 });
  vi.spyOn(localTextScanner, 'scan').mockRejectedValueOnce(new Error('Synthetic unavailable'));
  expect((await scanFile(teacher.context, file, { version: 1 }, key())).scan).toBe('Unavailable');
  vi.restoreAllMocks();
  expect((await scanFile(teacher.context, file, { version: 2 }, key())).state).toBe('Clean');
  await transitionNotice(teacher.context, notice, { version: 1, reason }, key());
  await expect(
    reviewNotice(teacher.context, notice, { version: 2, decision: 'Publish', reason }, key()),
  ).rejects.toMatchObject({ status: 403 });
  await reviewNotice(reviewer.context, notice, { version: 2, decision: 'Publish', reason }, key());
  job = await noticeJob(notice);
  expect((await noticeDto(student.context, notice)).body).toBe(input().body);
  expect((await api(`notices/${notice}`, outsider)).status).toBe(404);
  expect((await downloadFile(student.context, file)).bytes.toString()).toContain(
    'Synthetic private notice',
  );
  await expect(downloadFile(outsider.context, file)).rejects.toMatchObject({ status: 404 });
});
it('failed internal transport never undoes publication or claims external delivery; retry is exact once', async () => {
  vi.spyOn(internalAdapter, 'accept').mockRejectedValueOnce(
    new Error('Synthetic local delivery failure'),
  );
  expect((await dispatchJob(admin.context, job, key())).state).toBe('Failed');
  vi.restoreAllMocks();
  const db = await database(),
    j = await db.collection<DeliveryJob>('outboxEvents').findOne({ id: job });
  expect(j?.external).toEqual({ email: 'BlockedConfiguration', whatsapp: 'BlockedConfiguration' });
  expect((await db.collection<Notice>('erpNotices').findOne({ _id: notice }))?.state).toBe(
    'Published',
  );
  expect(await db.collection('erpNotifications').countDocuments({ sourceEventId: job })).toBe(0);
  const [a, b] = await Promise.all([
    dispatchJob(admin.context, job, key()),
    dispatchJob(admin.context, job, key()),
  ]);
  expect(a.state).toBe('Completed');
  expect(b.state).toBe('Completed');
  expect(await db.collection('erpNotifications').countDocuments({ sourceEventId: job })).toBe(2);
  const own = await inbox(student.context);
  expect(own.unread).toBe(1);
  expect(own.notifications[0].href).toBe(`/communications?record=${notice}`);
  expect((await inbox(outsider.context)).notifications).toEqual([]);
});
it('notification unread/read history is persisted, idempotent and own-only', async () => {
  const n = (await inbox(student.context)).notifications[0],
    k = key();
  expect(await markRead(student.context, n.id, k)).toEqual(
    await markRead(student.context, n.id, k),
  );
  expect((await inbox(student.context)).unread).toBe(0);
  expect((await inbox(student.context)).notifications[0].readAt).toBeTruthy();
  await expect(markRead(other.context, n.id, key())).rejects.toMatchObject({ status: 404 });
});
it('School/Grade/Section/Subject/Individual targets resolve current verified role and enrollment', async () => {
  const db = await database(),
    base = { roles: ['Student'] as ['Student'] },
    who = await actor(outsider.context);
  expect(await targets(db, { ...base, kind: 'Section', referenceId: f.sectionB })).toEqual(
    expect.arrayContaining([f.aUser, f.bUser]),
  );
  expect(await targets(db, { ...base, kind: 'Grade', referenceId: f.gradeId })).toEqual(
    expect.arrayContaining([f.aUser, f.bUser, who.user._id]),
  );
  expect(await targets(db, { ...base, kind: 'Individual', referenceId: f.aUser })).toEqual([
    f.aUser,
  ]);
  expect(
    await targets(db, {
      ...base,
      kind: 'Subject',
      referenceId: f.subjectId,
      sectionId: f.sectionB,
    }),
  ).toHaveLength(2);
  expect(await targets(db, { ...base, kind: 'School' })).toContain(f.aUser);
  expect(await targets(db, { kind: 'School', roles: ['Clerk'] })).not.toContain(f.aUser);
  const role = await db
      .collection<{ _id: string; grants: unknown[] }>('roles')
      .findOne({ _id: 'Teacher' }),
    roleId = key();
  await db.collection<{ _id: string }>('roleAssignments').insertOne({
    _id: roleId,
    schoolId: 'scott-local-demo',
    userId: f.aUser,
    roleId: 'Teacher',
    grants: role!.grants,
    enabled: true,
    validFrom: new Date('2000-01-01'),
    validUntil: new Date('2100-01-01'),
  } as { _id: string });
  try {
    expect(await targets(db, { kind: 'School', roles: ['Teacher'] })).not.toContain(f.aUser);
    expect(
      await targets(db, { kind: 'Section', referenceId: f.sectionB, roles: ['Student'] }),
    ).toContain(f.aUser);
  } finally {
    await db
      .collection<{ _id: string }>('roleAssignments')
      .updateOne({ _id: roleId }, { $set: { enabled: false } });
  }
});
it('future notices defer without delivery and repeat clicks do not consume retries', async () => {
  const n = await createNotice(
    teacher.context,
    {
      ...input(),
      title: `Synthetic Future Notice ${f.prefix}`,
      start: addDays(localDate(), 2),
      end: addDays(localDate(), 4),
    },
    key(),
  );
  await transitionNotice(teacher.context, n.id, { version: 1, reason }, key());
  await reviewNotice(reviewer.context, n.id, { version: 2, decision: 'Publish', reason }, key());
  const id = await noticeJob(n.id),
    a = await dispatchJob(admin.context, id, key()),
    b = await dispatchJob(admin.context, id, key());
  expect(a.state).toBe('Deferred');
  expect(b.version).toBe(a.version);
  expect((await api(`notices/${n.id}`, student)).status).toBe(404);
  expect(
    await (await database()).collection('erpNotifications').countDocuments({ sourceEventId: id }),
  ).toBe(0);
});
it('general ticket cannot be enumerated by peers; generic triage cannot download unassigned files', async () => {
  const k = key(),
    v = {
      category: 'Technical',
      title: `Synthetic support ${f.prefix}`,
      body: 'Synthetic private technical detail',
    };
  const a = await createTicket(student.context, v, k);
  expect(await createTicket(student.context, v, k)).toEqual(a);
  ticket = a.id;
  expect(a.reference).toMatch(/^ERP-[A-F0-9]{12}$/);
  expect((await api(`tickets/${ticket}`, other)).status).toBe(404);
  expect((await api(`tickets/${key()}`, other)).status).toBe(404);
  const u = await uploadFile(
    student.context,
    'Ticket',
    ticket,
    'Public',
    'report.txt',
    'text/plain',
    Buffer.from('Synthetic reporter evidence'),
    key(),
  );
  reportFile = u.id;
  await scanFile(student.context, u.id, { version: 1 }, key());
  expect((await ticketDto(admin.context, ticket)).files).toEqual([]);
  await expect(downloadFile(admin.context, reportFile)).rejects.toMatchObject({ status: 404 });
  expect((await downloadFile(student.context, reportFile)).bytes.toString()).toContain(
    'Synthetic reporter',
  );
});
it('assigned handler operates real states; reporter cannot read internal notes/files or self-resolve', async () => {
  const handlerId = (await actor(clerk.context)).user._id;
  await triageTicket(admin.context, ticket, { version: 1, assigneeId: handlerId, reason }, key());
  await expect(
    transitionTicket(student.context, ticket, { version: 2, state: 'Resolved', reason }, key()),
  ).rejects.toMatchObject({ status: 409 });
  await transitionTicket(clerk.context, ticket, { version: 2, state: 'InProgress', reason }, key());
  await replyTicket(
    clerk.context,
    ticket,
    { version: 3, text: 'Synthetic internal handler-only note', visibility: 'Internal' },
    key(),
  );
  const u = await uploadFile(
    clerk.context,
    'Ticket',
    ticket,
    'Internal',
    'internal.txt',
    'text/plain',
    Buffer.from('Synthetic private internal evidence'),
    key(),
  );
  internalFile = u.id;
  await scanFile(clerk.context, u.id, { version: 1 }, key());
  expect((await ticketDto(student.context, ticket)).messages).toEqual([]);
  expect((await ticketDto(student.context, ticket)).files.some((f) => f.id === internalFile)).toBe(
    false,
  );
  await expect(downloadFile(student.context, internalFile)).rejects.toMatchObject({ status: 404 });
  expect((await downloadFile(clerk.context, internalFile)).bytes.toString()).toContain(
    'Synthetic private internal',
  );
  await replyTicket(
    clerk.context,
    ticket,
    { version: 4, text: 'Synthetic visible resolution explanation', visibility: 'Public' },
    key(),
  );
  await transitionTicket(clerk.context, ticket, { version: 5, state: 'Waiting', reason }, key());
  await transitionTicket(clerk.context, ticket, { version: 6, state: 'InProgress', reason }, key());
  await transitionTicket(clerk.context, ticket, { version: 7, state: 'Resolved', reason }, key());
  await transitionTicket(student.context, ticket, { version: 8, state: 'Closed', reason }, key());
  expect((await ticketDto(student.context, ticket)).state).toBe('Closed');
  await expect(
    replyTicket(
      student.context,
      ticket,
      { version: 9, text: 'Synthetic after-close update', visibility: 'Public' },
      key(),
    ),
  ).rejects.toMatchObject({ status: 409 });
});
it('sensitive student ticket remains policy-blocked until explicit handler binding and reporter routing', async () => {
  const n = await createTicket(
    student.context,
    {
      category: 'Academic',
      title: `Synthetic sensitive case ${f.prefix}`,
      body: 'Synthetic confidential academic detail',
    },
    key(),
  );
  privateCase = n.id;
  expect((await ticketDto(student.context, privateCase)).routing).toBe('PolicyPending');
  expect((await api(`tickets/${privateCase}`, admin)).status).toBe(404);
  expect((await api(`tickets/${privateCase}`, clerk)).status).toBe(404);
  const clerkId = (await actor(clerk.context)).user._id;
  binder: {
    binding = (
      await bindHandler(
        admin.context,
        { category: 'Academic', userId: clerkId, syntheticOnly: true, reason },
        key(),
      )
    ).id;
    break binder;
  }
  expect((await api(`tickets/${privateCase}`, clerk)).status).toBe(404);
  await routeTicket(student.context, privateCase, { version: 1, reason }, key());
  expect((await ticketDto(clerk.context, privateCase)).handler).toBe(true);
  expect((await api(`tickets/${privateCase}`, admin)).status).toBe(404);
  await revokeHandler(admin.context, binding, { version: 1, reason }, key());
  expect((await ticketDto(student.context, privateCase)).routing).toBe('PolicyPending');
  expect((await api(`tickets/${privateCase}`, clerk)).status).toBe(404);
  expect((await communicationView(admin.context)).tickets.some((t) => t._id === privateCase)).toBe(
    false,
  );
});
it('Student payroll case and forged internal reporter notes/handlers/CSRF are denied', async () => {
  await expect(
    createTicket(
      student.context,
      {
        category: 'Payroll',
        title: 'Synthetic forbidden salary case',
        body: 'Synthetic payroll request',
      },
      key(),
    ),
  ).rejects.toMatchObject({ status: 403 });
  expect(
    (
      await api('tickets', student, {
        category: 'General',
        title: 'Synthetic forged owner',
        body: 'Synthetic text payload',
        reporterId: f.bUser,
      })
    ).status,
  ).toBe(400);
  expect(
    (
      await api(
        'tickets',
        student,
        { category: 'General', title: 'Synthetic CSRF case', body: 'Synthetic safe text' },
        { 'x-csrf-token': 'wrong' },
      )
    ).status,
  ).toBe(403);
  await expect(
    replyTicket(
      student.context,
      privateCase,
      { version: 2, text: 'Synthetic forged internal note', visibility: 'Internal' },
      key(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  await expect(
    bindHandler(
      student.context,
      { category: 'Payroll', userId: f.aUser, syntheticOnly: true, reason },
      key(),
    ),
  ).rejects.toMatchObject({ status: 403 });
  expect((await api('view?reporterId=forged', student)).status).toBe(400);
});
it('rejected attachment never streams, owner cannot upload internal; archive withdraws notice and inbox title', async () => {
  const u = await uploadFile(
    student.context,
    'Ticket',
    privateCase,
    'Public',
    'bad.txt',
    'text/plain',
    Buffer.from('Synthetic MALWARE-TEST evidence'),
    key(),
  );
  expect((await scanFile(student.context, u.id, { version: 1 }, key())).state).toBe('Rejected');
  expect((await api(`files/${u.id}`, student)).status).toBe(404);
  await expect(
    uploadFile(
      student.context,
      'Ticket',
      privateCase,
      'Internal',
      'forged.txt',
      'text/plain',
      Buffer.from('Synthetic internal attempt'),
      key(),
    ),
  ).rejects.toMatchObject({ status: 404 });
  await transitionNotice(teacher.context, notice, { version: 3, reason }, key(), true);
  expect((await api(`notices/${notice}`, student)).status).toBe(404);
  expect((await api(`files/${file}`, student)).status).toBe(404);
  expect(
    (await inbox(student.context)).notifications.find((n) => n.href?.includes(notice)),
  ).toBeUndefined();
});
it('current enrollment and revoked author scope are rechecked at worker and download boundaries', async () => {
  const n = await createNotice(
    teacher.context,
    {
      ...input(),
      title: `Synthetic enrollment change ${f.prefix}`,
      audience: {
        kind: 'Individual',
        referenceId: f.bUser,
        assignmentId: f.assignmentB,
        roles: ['Student'],
      },
    },
    key(),
  );
  await transitionNotice(teacher.context, n.id, { version: 1, reason }, key());
  await reviewNotice(reviewer.context, n.id, { version: 2, decision: 'Publish', reason }, key());
  const db = await database(),
    membership = await db.collection<Enrollment>('enrollments').findOne({
      schoolId: 'scott-local-demo',
      studentId: f.studentB,
      sectionId: f.sectionB,
      start: { $lte: localDate() },
      end: { $gt: localDate() },
    });
  expect(membership).toBeTruthy();
  await transitionEnrollment(
    admin.context,
    membership!._id,
    {
      expectedVersion: membership!.version,
      date: localDate(),
      state: 'Transferred',
      sectionId: f.sectionA,
      reason,
    },
    key(),
  );
  const result = await dispatchJob(admin.context, await noticeJob(n.id), key());
  expect(result.delivered).toBe(0);
  expect(result.skipped).toBe(1);
  expect((await api(`notices/${n.id}`, other)).status).toBe(404);
  const source = await createNotice(
    teacher.context,
    { ...input(), title: `Synthetic revocation notice ${f.prefix}` },
    key(),
  );
  await transitionNotice(teacher.context, source.id, { version: 1, reason }, key());
  await reviewNotice(
    reviewer.context,
    source.id,
    { version: 2, decision: 'Publish', reason },
    key(),
  );
  await db
    .collection<{ _id: string }>('scopeAssignments')
    .updateOne({ _id: f.assignmentB }, { $set: { revoked: true } });
  try {
    expect((await dispatchJob(admin.context, await noticeJob(source.id), key())).state).toBe(
      'Cancelled',
    );
  } finally {
    await db
      .collection<{ _id: string }>('scopeAssignments')
      .updateOne({ _id: f.assignmentB }, { $set: { revoked: false } });
  }
});
it('support creation rate limit is real and does not create the eleventh case', async () => {
  const fresh = await signedIdentity('Student');
  for (let n = 0; n < 10; n++)
    await createTicket(
      fresh.context,
      {
        category: 'General',
        title: `Synthetic rate case ${n}`,
        body: 'Synthetic rate limiting text',
      },
      key(),
    );
  await expect(
    createTicket(
      fresh.context,
      { category: 'General', title: 'Synthetic over limit', body: 'Synthetic rate limiting text' },
      key(),
    ),
  ).rejects.toMatchObject({ status: 429 });
});
it('notice Draft edits are versioned, cannot change to foreign scope and Principal author cannot self-publish', async () => {
  const v = input(),
    n = await createNotice(
      teacher.context,
      { ...v, title: `Synthetic editable notice ${f.prefix}` },
      key(),
    );
  await editNotice(
    teacher.context,
    n.id,
    {
      ...v,
      title: `Synthetic revised notice ${f.prefix}`,
      body: 'Synthetic explicitly revised private notice',
      version: 1,
    },
    key(),
  );
  expect((await noticeDto(teacher.context, n.id)).version).toBe(2);
  await expect(
    editNotice(teacher.context, n.id, { ...v, version: 1 }, key()),
  ).rejects.toMatchObject({ status: 409 });
  await expect(
    editNotice(
      teacher.context,
      n.id,
      { ...v, version: 2, audience: { ...v.audience, sectionId: f.sectionA } },
      key(),
    ),
  ).rejects.toMatchObject({ status: 403 });
  const own = await createNotice(
    admin.context,
    {
      ...v,
      title: `Synthetic self-review test ${f.prefix}`,
      audience: { kind: 'School', roles: ['Clerk'] },
    },
    key(),
  );
  await transitionNotice(admin.context, own.id, { version: 1, reason }, key());
  await expect(
    reviewNotice(admin.context, own.id, { version: 2, decision: 'Publish', reason }, key()),
  ).rejects.toMatchObject({ code: 'SELF_REVIEW_DENIED', status: 403 });
});
it('combined Principal/Student does not bypass sensitive participants or approve self-assignment', async () => {
  const combined = await signedIdentity('Principal', { roles: ['Principal', 'Student'] }),
    who = await actor(combined.context);
  expect((await api(`tickets/${privateCase}`, combined)).status).toBe(404);
  const own = await createTicket(
    combined.context,
    {
      category: 'General',
      title: 'Synthetic combined-role support',
      body: 'Synthetic self-assignment guard',
    },
    key(),
  );
  await expect(
    triageTicket(combined.context, own.id, { version: 1, assigneeId: who.user._id, reason }, key()),
  ).rejects.toMatchObject({ status: 409 });
  const limited = await signedIdentity('Principal', { actions: ['profile.read'] });
  expect(
    await targets(await database(), {
      kind: 'Individual',
      referenceId: (await actor(limited.context)).user._id,
      roles: ['Principal'],
    }),
  ).toEqual([]);
});
it('runtime credentials cannot rewrite support thread evidence or published recipient snapshots', async () => {
  const db = await database(),
    message = await db.collection<Message>('supportMessages').findOne({ ticketId: ticket }),
    recipient = await db.collection<Recipient>('noticeRecipients').findOne({ noticeId: notice });
  expect(message).toBeTruthy();
  expect(recipient).toBeTruthy();
  await expect(
    db
      .collection<Message>('supportMessages')
      .updateOne({ _id: message!._id }, { $set: { text: 'Synthetic forged thread rewrite' } }),
  ).rejects.toThrow();
  await expect(
    db.collection<Recipient>('noticeRecipients').deleteOne({ _id: recipient!._id }),
  ).rejects.toThrow();
});
it('count-only communication summaries match live record scopes without exposing private threads', async () => {
  const view = await communicationView(clerk.context),
    counts = await communicationCounts(clerk.context);
  expect(counts.ticketTotal).toBe(view.ticketTotal);
  expect(counts.noticeTotal).toBe(view.notices.length);
  const restricted = await signedIdentity('Clerk', { actions: ['notice.read', 'ticket.read'] });
  expect((await communicationCounts(restricted.context)).ticketTotal).toBe(0);
  expect(Object.keys(counts).sort()).toEqual(['noticeTotal', 'ticketTotal']);
});

it('withholds ticket attachment bytes if visibility or attachment state changes during storage read', async () => {
  const { privateLearningStore } = await import('@/server/learning/files'),
    created = await createTicket(
      student.context,
      {
        category: 'Technical',
        title: 'Synthetic raced attachment',
        body: 'Synthetic private fixture',
      },
      key(),
    ),
    uploaded = await uploadFile(
      student.context,
      'Ticket',
      created.id,
      'Public',
      'raced.txt',
      'text/plain',
      Buffer.from('Synthetic participant evidence'),
      key(),
    );
  await scanFile(student.context, uploaded.id, { version: 1 }, key());
  const read = privateLearningStore.read.bind(privateLearningStore);
  vi.spyOn(privateLearningStore, 'read').mockImplementationOnce(async (objectKey) => {
    const bytes = await read(objectKey);
    await scanFile(student.context, uploaded.id, { version: 2 }, key(), true);
    return bytes;
  });
  try {
    await expect(downloadFile(student.context, uploaded.id)).rejects.toMatchObject({ status: 404 });
  } finally {
    vi.restoreAllMocks();
  }
});
