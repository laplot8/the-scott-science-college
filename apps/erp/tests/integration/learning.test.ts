import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import { GET, POST } from '@/app/api/learning/[...segments]/route';
import { database, connection, previewTransaction } from '@/server/db';
import { installLearningScenarioClock } from '../learning-scenario-clock';
import { login, csrf } from '@/server/identity/auth';
import { cookieName } from '@/server/identity/cookies';
import {
  createItem,
  editItem,
  transitionItem,
  createSubmission,
  editSubmission,
  reviewSubmission,
  learningView,
  updatePolicy,
  policy,
} from '@/server/learning/service';
import {
  uploadFile,
  scanFile,
  downloadFile,
  localTextScanner,
  validateFile,
  privateLearningStore,
} from '@/server/learning/files';
import type { LearningFile, Item, Submission } from '@/server/learning/schema';
import { makeIdentity, signedIdentity, guardTestDatabase } from '../fixtures';
import { attendanceFixture } from '../attendance-fixtures';
import { createRecord, enroll } from '@/server/registry/service';
import { scopeFor } from '../fixtures';
const learningClock = installLearningScenarioClock();
type Signed = Pick<Awaited<ReturnType<typeof signedIdentity>>, 'token' | 'context'>;
let admin: Signed,
  teacher: Signed,
  otherTeacher: Signed,
  student: Signed,
  otherStudent: Signed,
  outsider: Signed,
  f: Awaited<ReturnType<typeof attendanceFixture>>,
  item: string,
  file: string,
  submission: string;
const key = () => randomUUID(),
  reason = 'Synthetic learning integration';
const itemData = (kind: 'Assignment' | 'Diary' | 'Material' = 'Assignment') => ({
  occurrenceId: f.lessonId,
  kind,
  title: `Synthetic ${kind} ${f.prefix}`,
  body: 'Synthetic source-backed local learning content',
  publishAt: '2026-10-19T08:00:00+05:00',
  ...(kind === 'Assignment' ? { dueAt: new Date(Date.now() + 86400000).toISOString() } : {}),
  reason,
});
beforeAll(async () => {
  await guardTestDatabase();
  admin = await signedIdentity('Principal');
  f = await attendanceFixture(admin.context);
  teacher = await login(f.attendanceTeacher.email, f.attendanceTeacher.password, key());
  otherTeacher = await signedIdentity('Teacher');
  const db = await database(),
    a = await db.collection<{ _id: string; email: string }>('users').findOne({ _id: f.aUser }),
    b = await db.collection<{ _id: string; email: string }>('users').findOne({ _id: f.bUser });
  const pw = (await makeIdentity('Student')).password;
  student = await login(a!.email, pw, key());
  otherStudent = await login(b!.email, pw, key());
  outsider = await signedIdentity('Student');
  const outsiderActor = await (await import('@/server/identity/policy')).actor(outsider.context);
  const person = await createRecord(
    admin.context,
    {
      data: {
        kind: 'Student',
        source: 'SyntheticLocal',
        code: `DEMO-CROSS-${f.prefix}`,
        name: 'Synthetic Cross Section Student',
        userId: outsiderActor.user._id,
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
  const otherActor = await (await import('@/server/identity/policy')).actor(otherTeacher.context);
  await scopeFor(otherActor.user._id, f.sectionB, f.subjectB);
});
afterAll(async () => {
  vi.restoreAllMocks();
  await (await connection()).close();
});
async function api(
  path: string,
  signed: Signed,
  input?: unknown,
  headers: Record<string, string> = {},
  raw?: Buffer,
) {
  const method = input === undefined && !raw ? 'GET' : 'POST';
  return (method === 'GET' ? GET : POST)(
    new NextRequest(`https://127.0.0.2:3443/api/learning/${path}`, {
      method,
      headers: {
        cookie: `${cookieName()}=${signed.token}`,
        origin: 'https://127.0.0.2:3443',
        'x-csrf-token': csrf(signed.context),
        'idempotency-key': key(),
        ...(method === 'POST' ? { 'content-type': 'application/json' } : {}),
        ...headers,
      },
      ...(method === 'POST' ? { body: raw ? new Uint8Array(raw) : JSON.stringify(input) } : {}),
    }),
    {
      params: Promise.resolve({
        segments: path.split('?')[0] === 'view' ? ['view'] : path.split('/'),
      }),
    },
  );
}
it('retains the inclusive seven-day boundary and rejects the next civil day without writes', async () => {
  const db = await database();
  expect((await policy(db)).editDays).toBe(7);
  const before = await db.collection('learningItems').countDocuments({ occurrenceId: f.lessonId });
  learningClock.at('2026-10-26'); // 19 October is exactly seven days earlier.
  const accepted = await previewTransaction(() =>
    createItem(
      teacher.context,
      { ...itemData('Diary'), title: 'Synthetic cutoff boundary' },
      key(),
    ),
  );
  expect(accepted.version).toBe(1);
  expect(await db.collection('learningItems').countDocuments({ occurrenceId: f.lessonId })).toBe(
    before,
  );
  learningClock.at('2026-10-27'); // The same source is now outside the unchanged window.
  await expect(
    previewTransaction(() =>
      createItem(
        teacher.context,
        { ...itemData('Diary'), title: 'Synthetic expired boundary' },
        key(),
      ),
    ),
  ).rejects.toMatchObject({ status: 409, code: 'LEARNING_CONFLICT' });
  expect(await db.collection('learningItems').countDocuments({ occurrenceId: f.lessonId })).toBe(
    before,
  );
  expect((await policy(db)).editDays).toBe(7);
});
it('creates only an assigned Teacher draft; no publication event or Student disclosure', async () => {
  await expect(createItem(otherTeacher.context, itemData(), key())).rejects.toMatchObject({
    status: 403,
  });
  await expect(createItem(student.context, itemData(), key())).rejects.toMatchObject({
    status: 403,
  });
  const k = key(),
    input = itemData();
  const [a, b] = await Promise.all([
    createItem(teacher.context, input, k),
    createItem(teacher.context, input, k),
  ]);
  expect(a).toEqual(b);
  item = a.id;
  expect((await learningView(student.context)).items.some((i) => i._id === item)).toBe(false);
  expect(
    await (
      await database()
    )
      .collection('outboxEvents')
      .countDocuments({ kind: 'learning-published', resourceId: item }),
  ).toBe(0);
});
it('validates extension/MIME/size/path, quarantines real private bytes and blocks pending download', async () => {
  for (const [n, m, s] of [
    ['../bad.txt', 'text/plain', 10],
    ['x.html', 'text/html', 20],
    ['x.txt', 'text/plain', 65537],
    ['x.txt', 'application/pdf', 20],
  ] as const)
    expect(() => validateFile(n, m, s)).toThrow();
  const bytes = Buffer.from('Synthetic private class notes'),
    k = key();
  const a = await uploadFile(teacher.context, item, 'Item', 'notes.txt', 'text/plain', bytes, k);
  file = a.id;
  expect(
    await uploadFile(teacher.context, item, 'Item', 'notes.txt', 'text/plain', bytes, k),
  ).toEqual(a);
  await expect(
    uploadFile(
      teacher.context,
      item,
      'Item',
      'notes.txt',
      'text/plain',
      Buffer.from('Synthetic different bytes'),
      k,
    ),
  ).rejects.toMatchObject({ status: 409 });
  await expect(downloadFile(student.context, file)).rejects.toMatchObject({ status: 404 });
  await expect(
    transitionItem(teacher.context, item, { version: 1, transition: 'Publish', reason }, key()),
  ).rejects.toMatchObject({ status: 409 });
});
it('scanner outage stays quarantined, then explicit retry passes; object keys never leave view', async () => {
  const spy = vi
    .spyOn(localTextScanner, 'scan')
    .mockRejectedValueOnce(new Error('Synthetic scanner unavailable'));
  expect((await scanFile(teacher.context, file, { version: 1 }, key())).scan).toBe('Unavailable');
  spy.mockRestore();
  await expect(downloadFile(teacher.context, file)).rejects.toMatchObject({ status: 404 });
  expect((await scanFile(teacher.context, file, { version: 2 }, key())).state).toBe('Clean');
  const v = await learningView(teacher.context);
  expect(v.files.find((f) => f._id === file)).not.toHaveProperty('objectKey');
  expect(v.files.find((f) => f._id === file)).not.toHaveProperty('digest');
});
it('publishes once, aggregates correct academic date and streams only enrolled class downloads', async () => {
  const k = key();
  const v = { version: 1, transition: 'Publish', reason };
  expect(await transitionItem(teacher.context, item, v, k)).toEqual(
    await transitionItem(teacher.context, item, v, k),
  );
  expect(
    await (
      await database()
    )
      .collection('outboxEvents')
      .countDocuments({ kind: 'learning-published', resourceId: item, state: 'PendingInternal' }),
  ).toBe(1);
  expect(
    (await learningView(student.context, { date: '2026-10-19' })).items.some((i) => i._id === item),
  ).toBe(true);
  expect(
    (await learningView(student.context, { date: '2026-10-20' })).items.some((i) => i._id === item),
  ).toBe(false);
  expect((await downloadFile(student.context, file)).bytes.toString()).toBe(
    'Synthetic private class notes',
  );
  const r = await api(`files/${file}`, student);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-disposition')).toBe('attachment; filename="notes.txt"');
  expect(r.headers.get('cache-control')).toContain('no-store');
  expect(r.headers.get('x-content-type-options')).toBe('nosniff');
  const grouped = await learningView(student.context, { date: '2026-10-19' });
  expect(grouped.diaryGroups.flatMap((g) => g.entries).some((e) => e.id === item)).toBe(true);
  expect(grouped.diaryGroups[0].subjectName).toContain('Synthetic');
  await expect(downloadFile(outsider.context, file)).rejects.toMatchObject({ status: 403 });
  await expect(downloadFile(otherTeacher.context, file)).rejects.toMatchObject({ status: 403 });
  expect((await api(`history/${item}`, student)).status).toBe(403);
});
it('creates own submission identity and prevents classmate overwrites or unsubmitted draft review', async () => {
  const s = await createSubmission(
    student.context,
    { itemId: item, text: 'Synthetic own student answer' },
    key(),
  );
  submission = s.id;
  expect((await learningView(teacher.context)).submissions.some((s) => s._id === submission)).toBe(
    false,
  );
  await expect(
    editSubmission(
      otherStudent.context,
      submission,
      { version: 1, text: 'Synthetic classmate overwrite' },
      key(),
    ),
  ).rejects.toMatchObject({ status: 403 });
  await expect(
    reviewSubmission(
      teacher.context,
      submission,
      { version: 1, feedback: 'Synthetic premature review' },
      key(),
    ),
  ).rejects.toMatchObject({ status: 403 });
  const other = await createSubmission(
    otherStudent.context,
    { itemId: item, text: 'Synthetic other own work' },
    key(),
  );
  expect(other.id).not.toBe(submission);
  await expect(
    createSubmission(outsider.context, { itemId: item, text: 'Synthetic outside work' }, key()),
  ).rejects.toMatchObject({ status: 403 });
  expect(
    (
      await api('submissions', student, {
        itemId: item,
        text: 'Synthetic forged author',
        ownerId: f.bUser,
      })
    ).status,
  ).toBe(400);
});
it('keeps submission files private to owner until explicit scan and actual submitted review', async () => {
  const u = await uploadFile(
    student.context,
    submission,
    'Submission',
    'answer.md',
    'text/markdown',
    Buffer.from('Synthetic student attachment'),
    key(),
  );
  await expect(
    editSubmission(student.context, submission, { version: 1, confirm: true }, key(), true),
  ).rejects.toMatchObject({ status: 409 });
  await scanFile(student.context, u.id, { version: 1 }, key());
  await expect(downloadFile(otherStudent.context, u.id)).rejects.toMatchObject({ status: 403 });
  await expect(downloadFile(teacher.context, u.id)).rejects.toMatchObject({ status: 403 });
  const k = key();
  const r = await editSubmission(
    student.context,
    submission,
    { version: 1, confirm: true },
    k,
    true,
  );
  expect(r.version).toBe(2);
  expect(
    await editSubmission(student.context, submission, { version: 1, confirm: true }, k, true),
  ).toEqual(r);
  expect((await downloadFile(teacher.context, u.id)).bytes.toString()).toBe(
    'Synthetic student attachment',
  );
});
it('Teacher reviews only assigned subject, retains actual submission timestamp and revision feedback', async () => {
  await expect(
    reviewSubmission(
      otherTeacher.context,
      submission,
      { version: 2, feedback: 'Synthetic unrelated review' },
      key(),
    ),
  ).rejects.toMatchObject({ status: 403 });
  await reviewSubmission(
    teacher.context,
    submission,
    { version: 2, feedback: 'Synthetic qualitative feedback, revise the explanation' },
    key(),
  );
  const s = await (
    await database()
  )
    .collection<Submission>('learningSubmissions')
    .findOne({ _id: submission });
  expect(s?.state).toBe('Reviewed');
  expect(s?.submittedAt).toBeInstanceOf(Date);
  expect(s?.late).toBe(false);
  expect(s?.attempt).toBe(1);
  await editSubmission(
    student.context,
    submission,
    { version: 3, text: 'Synthetic improved second attempt' },
    key(),
  );
  await expect(
    reviewSubmission(
      teacher.context,
      submission,
      { version: 3, feedback: 'Synthetic stale review' },
      key(),
    ),
  ).rejects.toMatchObject({ status: 403 });
  await editSubmission(student.context, submission, { version: 4, confirm: true }, key(), true);
  const next = await (
    await database()
  )
    .collection<Submission>('learningSubmissions')
    .findOne({ _id: submission });
  expect(next?.attempt).toBe(2);
  expect(next?.firstSubmittedAt).toEqual(s?.firstSubmittedAt);
  expect(next?.feedback).toBeUndefined();
  expect(
    await (
      await database()
    )
      .collection('registryRevisions')
      .countDocuments({ resourceId: submission }),
  ).toBe(5);
});
it('rejected bytes never download; unlink retains evidence and permits clean publication', async () => {
  const a = await createItem(teacher.context, itemData('Material'), key());
  const u = await uploadFile(
    teacher.context,
    a.id,
    'Item',
    'bad.txt',
    'text/plain',
    Buffer.from('Synthetic MALWARE-TEST <script>'),
    key(),
  );
  expect((await scanFile(teacher.context, u.id, { version: 1 }, key())).state).toBe('Rejected');
  await expect(downloadFile(teacher.context, u.id)).rejects.toMatchObject({ status: 404 });
  await expect(
    transitionItem(teacher.context, a.id, { version: 1, transition: 'Publish', reason }, key()),
  ).rejects.toMatchObject({ status: 409 });
  await scanFile(teacher.context, u.id, { version: 2 }, key(), true);
  expect(
    await (
      await database()
    )
      .collection<LearningFile>('learningFiles')
      .findOne({ _id: u.id, attached: false, state: 'Rejected' }),
  ).toBeTruthy();
  await transitionItem(teacher.context, a.id, { version: 1, transition: 'Publish', reason }, key());
  expect((await api(`files/${u.id}`, student)).status).toBe(404);
});
it('versioned late policy rejects then allows with timestamp and policy evidence', async () => {
  const a = await createItem(
    teacher.context,
    { ...itemData(), dueAt: '2026-10-19T20:00:00+05:00' },
    key(),
  );
  await transitionItem(teacher.context, a.id, { version: 1, transition: 'Publish', reason }, key());
  const s = await createSubmission(
      student.context,
      { itemId: a.id, text: 'Synthetic late work' },
      key(),
    ),
    db = await database(),
    p = await policy(db);
  await expect(
    editSubmission(student.context, s.id, { version: 1, confirm: true }, key(), true),
  ).rejects.toMatchObject({ status: 409 });
  try {
    await updatePolicy(
      admin.context,
      { version: p.version, editDays: p.editDays, lateMode: 'Allow', reason },
      key(),
    );
    await editSubmission(student.context, s.id, { version: 1, confirm: true }, key(), true);
    const row = await db.collection<Submission>('learningSubmissions').findOne({ _id: s.id });
    expect(row?.late).toBe(true);
    expect(row?.policyVersion).toBe(p.version + 1);
  } finally {
    const now = await policy(db);
    await updatePolicy(
      admin.context,
      { version: now.version, editDays: p.editDays, lateMode: p.lateMode, reason },
      key(),
    );
  }
});
it('revision, optimistic locking and future publication preserve audience and append history', async () => {
  await expect(
    editItem(
      teacher.context,
      item,
      { version: 2, title: 'Synthetic changed', body: 'Synthetic revised content', reason },
      key(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  await transitionItem(teacher.context, item, { version: 2, transition: 'Revise', reason }, key());
  expect((await learningView(student.context)).items.some((i) => i._id === item)).toBe(false);
  await editItem(
    teacher.context,
    item,
    {
      version: 3,
      title: 'Synthetic revised assignment',
      body: 'Synthetic new publication body',
      reason,
    },
    key(),
  );
  await expect(
    editItem(
      teacher.context,
      item,
      { version: 3, title: 'Synthetic stale title', body: 'Synthetic stale body', reason },
      key(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  await transitionItem(teacher.context, item, { version: 4, transition: 'Publish', reason }, key());
  const h = await api(`history/${item}`, teacher);
  expect(h.status).toBe(200);
  expect((await h.json()).data.length).toBe(5);
  const future = await createItem(
    teacher.context,
    { ...itemData('Diary'), publishAt: new Date(Date.now() + 3600000).toISOString() },
    key(),
  );
  await transitionItem(
    teacher.context,
    future.id,
    { version: 1, transition: 'Publish', reason },
    key(),
  );
  expect((await learningView(student.context)).items.some((i) => i._id === future.id)).toBe(false);
});
it('supports bounded pagination/search/order and blocks CSRF or forged file mutations', async () => {
  const v = await learningView(student.context, {
    page: '2',
    kind: 'Diary',
    search: 'no matching synthetic title',
    sort: 'oldest',
  });
  expect(v.items).toEqual([]);
  expect(v.page).toBe(2);
  expect((await api('items', teacher, itemData(), { 'x-csrf-token': 'invalid' })).status).toBe(403);
  expect((await api(`files/${file}/unlink`, student, { version: 3 })).status).toBe(403);
  expect(
    (
      await api(
        `uploads/Item/${item}`,
        student,
        {},
        { 'content-type': 'text/plain', 'x-file-name': 'forged.txt' },
        Buffer.from('Synthetic forbidden bytes'),
      )
    ).status,
  ).toBe(403);
  expect((await api('view?ownerId=forged', student)).status).toBe(400);
});
it('revoked teaching scope denies reads, edits and downloads without partial audit publication', async () => {
  const db = await database();
  await db
    .collection<{ _id: string }>('scopeAssignments')
    .updateOne({ _id: f.assignmentB }, { $set: { revoked: true } });
  try {
    await expect(downloadFile(teacher.context, file)).rejects.toMatchObject({ status: 403 });
    await expect(
      transitionItem(teacher.context, item, { version: 5, transition: 'Revise', reason }, key()),
    ).rejects.toMatchObject({ status: 403 });
    expect((await db.collection<Item>('learningItems').findOne({ _id: item }))?.version).toBe(5);
  } finally {
    await db
      .collection<{ _id: string }>('scopeAssignments')
      .updateOne({ _id: f.assignmentB }, { $set: { revoked: false } });
  }
});
it('returns actual twenty-row pages, exact literal search and retained edit-cutoff decisions', async () => {
  const title = `Synthetic pagination ${f.prefix}`;
  for (let n = 0; n < 21; n++)
    await createItem(teacher.context, { ...itemData('Diary'), title: `${title} ${n}` }, key());
  const a = await learningView(teacher.context, { search: title, page: '1', sort: 'oldest' }),
    b = await learningView(teacher.context, { search: title, page: '2', sort: 'oldest' });
  expect(a.total).toBe(21);
  expect(a.items).toHaveLength(20);
  expect(b.items).toHaveLength(1);
  expect(a.items.some((i) => i._id === b.items[0]._id)).toBe(false);
  const db = await database(),
    p = await policy(db);
  try {
    await updatePolicy(
      admin.context,
      { version: p.version, editDays: 0, lateMode: p.lateMode, reason },
      key(),
    );
    await expect(createItem(teacher.context, itemData('Diary'), key())).rejects.toMatchObject({
      status: 409,
    });
  } finally {
    const now = await policy(db);
    await updatePolicy(
      admin.context,
      { version: now.version, editDays: p.editDays, lateMode: p.lateMode, reason },
      key(),
    );
  }
});
it('enforces retained byte quota before a seventeenth real private upload', async () => {
  const s = (await learningView(otherStudent.context)).submissions.find((s) => s.itemId === item)!;
  const bytes = Buffer.from('Synthetic ' + 'x'.repeat(65526));
  expect(bytes.length).toBe(65536);
  let lastKey = '',
    lastResult: { id: string; version: number } | undefined;
  for (let n = 0; n < 16; n++) {
    lastKey = key();
    lastResult = await uploadFile(
      otherStudent.context,
      s._id,
      'Submission',
      `quota-${n}.txt`,
      'text/plain',
      bytes,
      lastKey,
    );
  }
  expect(
    await uploadFile(
      otherStudent.context,
      s._id,
      'Submission',
      'quota-15.txt',
      'text/plain',
      bytes,
      lastKey,
    ),
  ).toEqual(lastResult);
  await expect(
    uploadFile(
      otherStudent.context,
      s._id,
      'Submission',
      'quota-over.txt',
      'text/plain',
      bytes,
      key(),
    ),
  ).rejects.toMatchObject({ code: 'FILE_QUOTA' });
});
it('combined Principal and Teacher roles do not expose unrelated student submissions', async () => {
  const title = `Synthetic combined-role ${f.prefix}`;
  const record = await createItem(teacher.context, { ...itemData(), title }, key());
  await transitionItem(
    teacher.context,
    record.id,
    { version: 1, transition: 'Publish', reason },
    key(),
  );
  const work = await createSubmission(
    student.context,
    { itemId: record.id, text: 'Synthetic combined-role private student work' },
    key(),
  );
  await editSubmission(student.context, work.id, { version: 1, confirm: true }, key(), true);
  const combined = await signedIdentity('Principal', { roles: ['Principal', 'Teacher'] });
  const v = await learningView(combined.context, { search: title });
  expect(v.items.some((i) => i._id === record.id)).toBe(true);
  expect(v.submissions.some((s) => s.itemId === record.id)).toBe(false);
  await expect(
    reviewSubmission(
      combined.context,
      work.id,
      { version: 2, feedback: 'Synthetic unassigned combined-role review' },
      key(),
    ),
  ).rejects.toMatchObject({ status: 403 });
});

it('rechecks attachment state and dated Teacher authority after private file I/O and audits only successful reads', async () => {
  const created = await createItem(
      teacher.context,
      { ...itemData('Material'), title: `Synthetic race ${key()}` },
      key(),
    ),
    uploaded = await uploadFile(
      teacher.context,
      created.id,
      'Item',
      'race.txt',
      'text/plain',
      Buffer.from('Synthetic private read race'),
      key(),
    );
  await scanFile(teacher.context, uploaded.id, { version: 1 }, key());
  const originalRead = privateLearningStore.read.bind(privateLearningStore),
    db = await database();
  const revokedScopeRead = vi
    .spyOn(privateLearningStore, 'read')
    .mockImplementationOnce(async (objectKey) => {
      const bytes = await originalRead(objectKey);
      await db
        .collection<{ _id: string }>('scopeAssignments')
        .updateOne({ _id: f.assignmentB }, { $set: { revoked: true } });
      return bytes;
    });
  try {
    await expect(downloadFile(teacher.context, uploaded.id)).rejects.toMatchObject({ status: 403 });
  } finally {
    revokedScopeRead.mockRestore();
    await db
      .collection<{ _id: string }>('scopeAssignments')
      .updateOne({ _id: f.assignmentB }, { $set: { revoked: false } });
  }
  expect((await downloadFile(teacher.context, uploaded.id)).bytes.toString()).toContain(
    'Synthetic private read race',
  );
  expect(
    await db
      .collection('auditEvents')
      .countDocuments({ action: 'private.attachment.read', resourceId: uploaded.id }),
  ).toBe(1);
  const withdrawnFileRead = vi
    .spyOn(privateLearningStore, 'read')
    .mockImplementationOnce(async (objectKey) => {
      const bytes = await originalRead(objectKey);
      await scanFile(teacher.context, uploaded.id, { version: 2 }, key(), true);
      return bytes;
    });
  try {
    await expect(downloadFile(teacher.context, uploaded.id)).rejects.toMatchObject({ status: 404 });
  } finally {
    withdrawnFileRead.mockRestore();
  }
  expect(
    await db
      .collection('auditEvents')
      .countDocuments({ action: 'private.attachment.read', resourceId: uploaded.id }),
  ).toBe(1);
});

it('aggregate learning monitoring matches canonical visible counts without widening role, source or subject authority', async () => {
  const { monitoredLearningCount } = await import('@/server/learning/service'),
    query = { from: '2026-10-19', to: '2026-10-19', sectionId: f.sectionB };
  expect(await monitoredLearningCount(admin.context, query)).toBe(
    (await learningView(admin.context, query)).total,
  );
  await expect(monitoredLearningCount(student.context, query)).rejects.toMatchObject({
    status: 403,
  });
  await expect(monitoredLearningCount(teacher.context, query)).rejects.toMatchObject({
    status: 403,
  });
  const db = await database();
  await db
    .collection<{ _id: string }>('scopeAssignments')
    .updateOne({ _id: f.assignmentB }, { $set: { revoked: true } });
  try {
    expect(await monitoredLearningCount(admin.context, query)).toBe(
      (await learningView(admin.context, query)).total,
    );
  } finally {
    await db
      .collection<{ _id: string }>('scopeAssignments')
      .updateOne({ _id: f.assignmentB }, { $set: { revoked: false } });
  }
});
