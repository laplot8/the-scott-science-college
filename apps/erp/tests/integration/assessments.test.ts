import { beforeAll, afterAll, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import { GET, POST } from '@/app/api/assessments/[...segments]/route';
import { database, connection } from '@/server/db';
import { login, csrf } from '@/server/identity/auth';
import { encrypt, newMfaSecret } from '@/server/identity/crypto';
import { cookieName } from '@/server/identity/cookies';
import {
  createAssessment,
  saveMarks,
  submitAssessment,
  reviewAssessment,
  beginCorrection,
  createScheme,
  updatePolicy,
  assessmentPolicy,
  assessmentView,
  studentResults,
  resultSheet,
} from '@/server/assessments/service';
import type { Assessment, Mark, Publication, GradeScheme } from '@/server/assessments/schema';
import type { User, Session } from '@/server/identity/types';
import { createRecord, enroll } from '@/server/registry/service';
import { signedIdentity, makeIdentity, guardTestDatabase, scopeFor } from '../fixtures';
import { assessmentFixture } from '../assessment-fixtures';
type Signed = Pick<Awaited<ReturnType<typeof signedIdentity>>, 'context' | 'token'>;
let admin: Signed,
  teacher: Signed,
  student: Signed,
  other: Signed,
  wrongTeacher: Signed,
  outsider: Signed,
  f: Awaited<ReturnType<typeof assessmentFixture>>,
  id: string,
  schemeId: string;
const key = () => randomUUID(),
  reason = 'Synthetic assessment integration';
const input = () => ({
  assignmentId: f.assignmentB,
  termId: f.termId,
  date: '2026-10-19',
  kind: 'Test',
  title: `Synthetic Assessment ${f.prefix}`,
  maximum: '100',
  schemeId,
  reason,
});
beforeAll(async () => {
  await guardTestDatabase();
  const db = await database();
  await db.collection<Assessment>('assessments').updateMany({ schoolId: 'scott-local-demo', state: 'InReview' }, { $set: { state: 'Draft' } });
  admin = await signedIdentity('Principal');
  f = await assessmentFixture(admin.context);
  teacher = await login(f.attendanceTeacher.email, f.attendanceTeacher.password, key());
  const pw = (await makeIdentity('Student')).password,
    a = await db.collection<{ _id: string; email: string }>('users').findOne({ _id: f.aUser }),
    b = await db.collection<{ _id: string; email: string }>('users').findOne({ _id: f.bUser });
  student = await login(a!.email, pw, key());
  other = await login(b!.email, pw, key());
  wrongTeacher = await signedIdentity('Teacher');
  const wrong = await (await import('@/server/identity/policy')).actor(wrongTeacher.context);
  await scopeFor(wrong.user._id, f.sectionB, f.subjectB);
  outsider = await signedIdentity('Student');
  const who = await (await import('@/server/identity/policy')).actor(outsider.context),
    p = await createRecord(
      admin.context,
      {
        data: {
          kind: 'Student',
          code: `DEMO-ASSESS-CROSS-${f.prefix}`,
          name: 'Synthetic Other Section Student',
          source: 'SyntheticLocal',
          userId: who.user._id,
        },
        reason,
      },
      key(),
    );
  await enroll(
    admin.context,
    { studentId: p.id, sectionId: f.sectionA, start: '2026-01-01', end: '2027-01-01', reason },
    key(),
  );
  schemeId = (
    await createScheme(
      admin.context,
      {
        name: `Synthetic Grades ${f.prefix}`,
        syntheticOnly: true,
        bands: [
          { label: 'A', minimumBasisPoints: 8000 },
          { label: 'PASS', minimumBasisPoints: 5000 },
          { label: 'REVIEW', minimumBasisPoints: 0 },
        ],
        reason,
      },
      key(),
    )
  ).id;
});
afterAll(async () => {
  await (await connection()).close();
});
async function api(path: string, s: Signed, body?: unknown, headers: Record<string, string> = {}) {
  const method = body === undefined ? 'GET' : 'POST';
  return (method === 'GET' ? GET : POST)(
    new NextRequest(`https://127.0.0.2:3443/api/assessments/${path}`, {
      method,
      headers: {
        cookie: `${cookieName()}=${s.token}`,
        origin: 'https://127.0.0.2:3443',
        'content-type': 'application/json',
        'x-csrf-token': csrf(s.context),
        'idempotency-key': key(),
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    { params: Promise.resolve({ segments: path.split('?')[0].split('/') }) },
  );
}
it('creates exact dated assigned roster with NotRecorded and one concurrent idempotent receipt', async () => {
  await expect(createAssessment(wrongTeacher.context, input(), key())).rejects.toMatchObject({
    status: 403,
  });
  await expect(createAssessment(student.context, input(), key())).rejects.toMatchObject({
    status: 403,
  });
  const k = key();
  const [a, b] = await Promise.all([
    createAssessment(teacher.context, input(), k),
    createAssessment(teacher.context, input(), k),
  ]);
  expect(a).toEqual(b);
  id = a.id;
  const marks = await (
    await database()
  )
    .collection<Mark>('assessmentMarks')
    .find({ assessmentId: id })
    .toArray();
  expect(marks).toHaveLength(2);
  expect(marks.every((m) => m.status === 'NotRecorded' && m.scoreUnits === undefined)).toBe(true);
  expect((await studentResults(student.context)).rows).toEqual([]);
});
it('rejects scores above maximum, duplicates, invalid status and foreign student without partial writes', async () => {
  for (const marks of [
    [{ studentId: f.studentA, status: 'Scored', score: '100.01' }],
    [
      { studentId: f.studentA, status: 'Scored', score: '0' },
      { studentId: f.studentA, status: 'Absent' },
    ],
    [{ studentId: randomUUID(), status: 'Scored', score: '10' }],
  ])
    await expect(
      saveMarks(teacher.context, id, { version: 1, marks, reason }, key()),
    ).rejects.toMatchObject({ status: 409 });
  expect(
    (
      await api(`${id}/marks`, teacher, {
        version: 1,
        marks: [{ studentId: f.studentA, status: 'Absent', score: '0' }],
        reason,
      })
    ).status,
  ).toBe(400);
  expect(
    (await (await database()).collection<Assessment>('assessments').findOne({ _id: id }))?.version,
  ).toBe(1);
});
it('independent review blocks missing default policy and Teacher direct publication', async () => {
  await saveMarks(
    teacher.context,
    id,
    {
      version: 1,
      marks: [
        {
          studentId: f.studentA,
          status: 'Scored',
          score: '0',
          remark: '=Synthetic recorded zero remark',
        },
      ],
      reason,
    },
    key(),
  );
  await submitAssessment(teacher.context, id, { version: 2, reason }, key());
  await expect(
    reviewAssessment(teacher.context, id, { version: 3, decision: 'Publish', reason }, key()),
  ).rejects.toMatchObject({ status: 403 });
  await expect(
    reviewAssessment(admin.context, id, { version: 3, decision: 'Publish', reason }, key()),
  ).rejects.toMatchObject({ status: 409 });
  expect((await studentResults(student.context)).rows).toEqual([]);
  await reviewAssessment(admin.context, id, { version: 3, decision: 'Return', reason }, key());
});
it('explicit demo missing policy publishes zero distinctly from NotRecorded, Student A/B fields remain isolated', async () => {
  const db = await database(),
    p = await assessmentPolicy(db);
  try {
    await updatePolicy(
      admin.context,
      {
        version: p.version,
        editDays: p.editDays,
        correctionDays: p.correctionDays,
        allowNotRecorded: true,
        reason,
      },
      key(),
    );
    await submitAssessment(teacher.context, id, { version: 4, reason }, key());
    const k = key(),
      v = { version: 5, decision: 'Publish', reason };
    expect(await reviewAssessment(admin.context, id, v, k)).toEqual(
      await reviewAssessment(admin.context, id, v, k),
    );
    const a = await studentResults(student.context),
      b = await studentResults(other.context);
    expect(a.rows[0]).toMatchObject({
      status: 'Scored',
      scoreUnits: 0,
      grade: 'REVIEW',
      percentageBasisPoints: 0,
    });
    expect(b.rows[0]).toMatchObject({ status: 'NotRecorded', scoreUnits: null, grade: null });
    expect(b.rows[0].remark).toBe('');
    expect(JSON.stringify(a)).not.toContain(f.studentBCode);
    expect(JSON.stringify(a)).not.toContain('reviewerId');
    expect((await studentResults(outsider.context)).rows).toEqual([]);
  } finally {
    const now = await assessmentPolicy(db);
    await updatePolicy(
      admin.context,
      {
        version: now.version,
        editDays: p.editDays,
        correctionDays: p.correctionDays,
        allowNotRecorded: p.allowNotRecorded,
        reason,
      },
      key(),
    );
  }
});
it('preserves publication while correction is pending, then publishes revised source total and history', async () => {
  await expect(
    saveMarks(
      teacher.context,
      id,
      { version: 6, marks: [{ studentId: f.studentA, status: 'Scored', score: '80' }], reason },
      key(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  await beginCorrection(teacher.context, id, { version: 6, reason }, key());
  await saveMarks(
    teacher.context,
    id,
    {
      version: 7,
      marks: [
        {
          studentId: f.studentA,
          status: 'Scored',
          score: '80.25',
          remark: 'Synthetic corrected recorded remark',
        },
        { studentId: f.studentB, status: 'Absent', remark: '' },
      ],
      reason,
    },
    key(),
  );
  expect((await studentResults(student.context)).summary.totalUnits).toBe(0);
  await submitAssessment(teacher.context, id, { version: 8, reason }, key());
  await reviewAssessment(admin.context, id, { version: 9, decision: 'Publish', reason }, key());
  const current = await studentResults(student.context),
    history = await studentResults(student.context, { history: 'true' });
  expect(current.rows).toHaveLength(1);
  expect(current.summary).toMatchObject({
    totalUnits: 8025,
    percentageBasisPoints: 8025,
    grade: 'A',
  });
  expect(history.rows.map((r) => r.scoreUnits).sort()).toEqual([0, 8025]);
  expect(history.summary.recorded).toBe(1);
  expect(history.summary.totalUnits).toBe(8025);
  expect((await studentResults(other.context)).rows[0]).toMatchObject({
    status: 'Absent',
    scoreUnits: null,
    grade: null,
  });
  expect(
    await (await database()).collection('registryRevisions').countDocuments({ resourceId: id }),
  ).toBeGreaterThanOrEqual(7);
  expect(
    await (
      await database()
    )
      .collection('outboxEvents')
      .countDocuments({ kind: 'assessment-published', resourceId: id }),
  ).toBe(2);
});
it('result sheets are own-only, filtered and formula safe; historical source grading remains reproducible', async () => {
  const rows = (await studentResults(student.context, { history: 'true' })).rows,
    old = rows.find((r) => r.publicationNumber === 1)!;
  const csv = await resultSheet(student.context, id, old.publicationId);
  expect(csv).toContain("'=Synthetic recorded zero remark");
  expect(csv).not.toContain(f.studentBCode);
  const r = await api(`${id}/sheet?publicationId=${old.publicationId}`, student);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-disposition')).toContain('attachment');
  expect((await api(`${id}/sheet`, outsider)).status).toBe(404);
  expect((await studentResults(student.context, { subjectId: f.subjectB })).rows).toEqual([]);
  await createScheme(
    admin.context,
    {
      name: `Synthetic Changed Grades ${f.prefix}`,
      syntheticOnly: true,
      bands: [
        { label: 'NEW', minimumBasisPoints: 0 },
        { label: 'INVALID', minimumBasisPoints: 0 },
      ],
      reason,
    },
    key(),
  ).then(
    () => {
      throw Error('Should reject duplicate threshold');
    },
    () => undefined,
  );
  const p = await (
    await database()
  )
    .collection<Publication>('assessmentPublications')
    .findOne({ _id: old.publicationId });
  expect(p?.scheme?._id).toBe(schemeId);
  expect(p?.marks.find((m) => m.studentId === f.studentA)?.scoreUnits).toBe(0);
  await expect(
    (await database())
      .collection<Publication>('assessmentPublications')
      .updateOne({ _id: old.publicationId }, { $set: { sourceHash: 'forged' } }),
  ).rejects.toThrow();
  await expect(
    (await database()).collection<GradeScheme>('gradeSchemes').deleteOne({ _id: schemeId }),
  ).rejects.toThrow();
});
it('no scheme computes no percentage or grade; explicit exemption is not absence or zero', async () => {
  const v = input();
  const { schemeId: _, ...without } = v;
  void _;
  const a = await createAssessment(
    teacher.context,
    { ...without, title: `Synthetic Ungraded ${f.prefix}` },
    key(),
  );
  await saveMarks(
    teacher.context,
    a.id,
    {
      version: 1,
      marks: [
        { studentId: f.studentA, status: 'Scored', score: '50' },
        { studentId: f.studentB, status: 'Exempt' },
      ],
      reason,
    },
    key(),
  );
  await submitAssessment(teacher.context, a.id, { version: 2, reason }, key());
  await reviewAssessment(admin.context, a.id, { version: 3, decision: 'Publish', reason }, key());
  expect(
    (await studentResults(student.context)).rows.find((r) => r.assessmentId === a.id),
  ).toMatchObject({ scoreUnits: 5000, grade: null, percentageBasisPoints: null });
  expect(
    (await studentResults(other.context)).rows.find((r) => r.assessmentId === a.id),
  ).toMatchObject({ status: 'Exempt', scoreUnits: null });
});
it('cross-subject Teacher and revoked scope deny direct writes, review and result listing', async () => {
  await expect(
    saveMarks(
      wrongTeacher.context,
      id,
      { version: 10, marks: [{ studentId: f.studentA, status: 'Scored', score: '99' }], reason },
      key(),
    ),
  ).rejects.toMatchObject({ status: 403 });
  expect((await assessmentView(wrongTeacher.context)).assessments).toEqual([]);
  const db = await database();
  await db
    .collection<{ _id: string }>('scopeAssignments')
    .updateOne({ _id: f.assignmentB }, { $set: { revoked: true } });
  try {
    await expect(
      beginCorrection(teacher.context, id, { version: 10, reason }, key()),
    ).rejects.toMatchObject({ status: 403 });
  } finally {
    await db
      .collection<{ _id: string }>('scopeAssignments')
      .updateOne({ _id: f.assignmentB }, { $set: { revoked: false } });
  }
});
it('combined author Principal cannot self-review; Principal summary omits private identity rows', async () => {
  await beginCorrection(teacher.context, id, { version: 10, reason }, key());
  await submitAssessment(teacher.context, id, { version: 11, reason }, key());
  const db = await database(),
    a = await (await import('@/server/identity/policy')).actor(teacher.context),
    definition = await db
      .collection<{ _id: string; grants: unknown[] }>('roles')
      .findOne({ _id: 'Principal' }),
    assignmentId = key();
  const secret = newMfaSecret();
  await db.collection<User>('users').updateOne(
    { _id: a.user._id },
    { $set: { mfaEncrypted: encrypt(secret), mfaCounter: -1 } },
  );
  await db.collection<Session>('sessions').updateOne(
    { _id: teacher.context.tokenHash },
    { $set: { mfaVerifiedAt: new Date() } },
  );
  await db.collection<{ _id: string }>('roleAssignments').insertOne({
    _id: assignmentId,
    schoolId: 'scott-local-demo',
    userId: a.user._id,
    roleId: 'Principal',
    grants: definition!.grants,
    enabled: true,
    validFrom: new Date('2000-01-01'),
    validUntil: new Date('2100-01-01'),
  } as { _id: string });
  try {
    await expect(
      reviewAssessment(teacher.context, id, { version: 12, decision: 'Publish', reason }, key()),
    ).rejects.toMatchObject({ status: 403, code: 'SELF_REVIEW_DENIED' });
  } finally {
    await db
      .collection<{ _id: string }>('roleAssignments')
      .updateOne({ _id: assignmentId }, { $set: { enabled: false } });
    await db.collection<User>('users').updateOne(
      { _id: a.user._id },
      { $unset: { mfaEncrypted: '', mfaCounter: '' } },
    );
    await db.collection<Session>('sessions').updateOne(
      { _id: teacher.context.tokenHash },
      { $unset: { mfaVerifiedAt: '' } },
    );
  }
  await reviewAssessment(admin.context, id, { version: 12, decision: 'Return', reason }, key());
  const v = await assessmentView(admin.context);
  expect(v.aggregate?.scored).toBeGreaterThan(0);
  expect(v.assessments).toEqual([]);
  expect(JSON.stringify(v.aggregate)).not.toContain(f.studentACode);
});
it('CSRF, unknown owner, invalid calendar, foreign term and stale version fail closed', async () => {
  expect((await api('create', teacher, input(), { 'x-csrf-token': 'wrong' })).status).toBe(403);
  expect((await api('create', teacher, { ...input(), ownerId: f.aUser })).status).toBe(400);
  expect((await api('create', teacher, { ...input(), date: '2026-02-30' })).status).toBe(400);
  await expect(
    createAssessment(teacher.context, { ...input(), termId: f.sectionA }, key()),
  ).rejects.toMatchObject({ status: 409 });
  await expect(
    beginCorrection(teacher.context, id, { version: 1, reason }, key()),
  ).rejects.toMatchObject({ status: 409 });
});
