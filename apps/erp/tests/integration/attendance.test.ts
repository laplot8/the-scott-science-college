import { beforeAll, afterAll, beforeEach, afterEach, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import { GET, POST } from '@/app/api/attendance/[...segments]/route';
import { database, connection } from '@/server/db';
import { cookieName } from '@/server/identity/cookies';
import { login, csrf } from '@/server/identity/auth';
import * as policy from '@/server/identity/policy';
import {
  previewAttendance,
  confirmAttendance,
  attendanceView,
  requestLeave,
  reviewLeave,
  requestCorrection,
  reviewCorrection,
  recordEmployee,
  verifyEmployee,
  requestEmployeeCorrection,
  reviewEmployeeCorrection,
  updatePolicy,
} from '@/server/attendance/service';
import { availableReplacementTeachers } from '@/server/scheduling/service';
import { createRecord, enroll, updateRecord, retireAllocation } from '@/server/registry/service';
import type { RegistryRecord } from '@/server/registry/schema';
import type { Occurrence } from '@/server/scheduling/schema';
import type {
  Preview,
  AttendanceSession,
  StudentAttendance,
  AttendancePolicy,
} from '@/server/attendance/schema';
import { signedIdentity, guardTestDatabase, makeIdentity } from '../fixtures';
import { attendanceFixture } from '../attendance-fixtures';
type Signed = Pick<Awaited<ReturnType<typeof signedIdentity>>, 'token' | 'context'>;
let admin: Signed,
  clerk: Signed,
  teacher: Signed,
  student: Signed,
  otherStudent: Signed,
  staff: Signed,
  f: Awaited<ReturnType<typeof attendanceFixture>>,
  preview: Awaited<ReturnType<typeof previewAttendance>>,
  sessionId: string;
beforeAll(async () => {
  await guardTestDatabase();
  admin = await signedIdentity('Principal');
  clerk = await signedIdentity('Clerk');
  f = await attendanceFixture(admin.context);
  teacher = await login(f.attendanceTeacher.email, f.attendanceTeacher.password, randomUUID());
  const db = await database();
  const a = await db.collection<{ _id: string; email: string }>('users').findOne({ _id: f.aUser }),
    b = await db.collection<{ _id: string; email: string }>('users').findOne({ _id: f.bUser });
  const password = (await makeIdentity('Student')).password;
  student = await login(a!.email, password, randomUUID());
  otherStudent = await login(b!.email, password, randomUUID());
  staff = await login(f.staffLogin.email, f.staffLogin.password, randomUUID());
});
// The retained scenario uses 19–26 October 2026. Freeze only the test school
// date. The real clock continues to govern authentication and preview expiry.
beforeEach(() => {
  vi.spyOn(policy, 'localDate').mockReturnValue('2026-10-20');
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(async () => {
  await (await connection()).close();
});
async function api(
  path: string,
  method: string,
  signed: Signed,
  input?: unknown,
  headers: Record<string, string> = {},
) {
  return (method === 'GET' ? GET : POST)(
    new NextRequest(`https://127.0.0.2:3443/api/attendance/${path}`, {
      method,
      headers: {
        cookie: `${cookieName()}=${signed.token}`,
        origin: 'https://127.0.0.2:3443',
        'content-type': 'application/json',
        'x-csrf-token': csrf(signed.context),
        'idempotency-key': randomUUID(),
        ...headers,
      },
      ...(input === undefined ? {} : { body: JSON.stringify(input) }),
    }),
    { params: Promise.resolve({ segments: path.split('/') }) },
  );
}
it('lets the assigned teacher read the class list without creating a session', async () => {
  const db = await database();
  const filter = { occurrenceId: f.lessonId };
  const sessions = db.collection<AttendanceSession>('attendanceSessions');
  const before = await sessions.countDocuments(filter);
  const response = await api(`roster/${f.lessonId}`, 'GET', teacher);
  expect(response.status).toBe(200);
  const { data } = await response.json();
  expect(data.map((row: { studentId: string }) => row.studentId).sort()).toEqual(
    [f.studentA, f.studentB].sort(),
  );
  expect(
    data.every((row: Record<string, unknown>) => row.status === 'Present' && !('ownerId' in row)),
  ).toBe(true);
  expect(await sessions.countDocuments(filter)).toBe(before);
  expect((await api(`roster/${f.lessonId}`, 'GET', student)).status).toBe(403);
});
it('pending leave never becomes Leave in the server-resolved preview', async () => {
  await requestLeave(
    student.context,
    {
      personId: f.studentA,
      start: '2026-10-19',
      end: '2026-10-20',
      reason: 'Synthetic pending student leave',
      evidence: 'Synthetic test evidence',
    },
    randomUUID(),
  );
  preview = await previewAttendance(
    teacher.context,
    {
      occurrenceId: f.lessonId,
      absentCodes: [f.studentBCode],
      reason: 'Synthetic reviewed absences',
    },
    randomUUID(),
  );
  expect(preview.rows.find((r) => r.studentId === f.studentA)?.status).toBe('Present');
  expect(preview.counts).toMatchObject({ total: 2, present: 1, absent: 1, leave: 0 });
  sessionId = preview.sessionId;
});
it('exactly-once confirmation locks session, writes all rows and one audit/outbox receipt', async () => {
  const key = randomUUID(),
    input = {
      previewId: preview.id,
      expectedVersion: preview.version,
      confirm: true,
      reason: 'Confirm synthetic full roster',
    };
  const replies = await Promise.all([
    confirmAttendance(teacher.context, input, key),
    confirmAttendance(teacher.context, input, key),
  ]);
  expect(replies[0]).toEqual(replies[1]);
  const db = await database();
  expect(await db.collection('studentAttendance').countDocuments({ sessionId })).toBe(2);
  expect(
    await db
      .collection('auditEvents')
      .countDocuments({ requestId: key, action: 'attendance.take' }),
  ).toBe(1);
  expect(
    (await db.collection<AttendanceSession>('attendanceSessions').findOne({ _id: sessionId }))
      ?.state,
  ).toBe('Locked');
  const jobs = await db
    .collection('outboxEvents')
    .find({ kind: 'guardian-absence', sessionId })
    .toArray();
  expect(jobs).toHaveLength(1);
  expect(jobs[0].state).toBe('BlockedConfiguration');
  await expect(confirmAttendance(teacher.context, input, randomUUID())).rejects.toMatchObject({
    status: 409,
  });
});
it('student personal records never disclose classmates or restricted leave evidence', async () => {
  const view = await attendanceView(student.context);
  expect(view.studentRows.every((r) => r.studentId === f.studentA)).toBe(true);
  expect(view.sessions.flatMap((s) => s.roster).every((r) => r.studentId === f.studentA)).toBe(
    true,
  );
  expect(view.leaves.every((l) => l.personId === f.studentA)).toBe(true);
  expect(JSON.stringify(await attendanceView(otherStudent.context))).not.toContain(
    'Synthetic test evidence',
  );
});
it('teacher without this assignment cannot preview or forge attendance API input', async () => {
  const wrong = await signedIdentity('Teacher');
  await expect(
    previewAttendance(
      wrong.context,
      { occurrenceId: f.lessonId, absentCodes: [], reason: 'Wrong teacher attempt' },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 403 });
  expect(
    (
      await api('preview', 'POST', student, {
        occurrenceId: f.lessonId,
        absentCodes: [],
        reason: 'Student actor injection',
      })
    ).status,
  ).toBe(403);
});
it('locked attendance needs independently reviewed correction, never direct overwrite', async () => {
  const input = {
    sessionId,
    expectedVersion: 2,
    changes: [{ studentId: f.studentB, status: 'Present' }],
    reason: 'Synthetic corrected roll selection',
  };
  const c = await requestCorrection(teacher.context, input, randomUUID());
  expect(
    (
      await (
        await database()
      )
        .collection<StudentAttendance>('studentAttendance')
        .findOne({ sessionId, studentId: f.studentB })
    )?.status,
  ).toBe('Absent');
  await expect(
    reviewCorrection(
      teacher.context,
      c.id,
      { expectedVersion: 1, decision: 'Approved', reason: 'Teacher self approval' },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 403 });
  await reviewCorrection(
    admin.context,
    c.id,
    { expectedVersion: 1, decision: 'Approved', reason: 'Independent synthetic correction review' },
    randomUUID(),
  );
  const row = await (
    await database()
  )
    .collection<StudentAttendance>('studentAttendance')
    .findOne({ sessionId, studentId: f.studentB });
  expect(row).toMatchObject({ status: 'Present', version: 2 });
  expect(
    await (
      await database()
    )
      .collection('registryRevisions')
      .countDocuments({ resourceId: row!._id }),
  ).toBe(1);
});
it('approved leave is required for Leave correction and cancellation cannot orphan recorded Leave', async () => {
  const leaves = (await attendanceView(student.context)).leaves,
    l = leaves.find((l) => l.personId === f.studentA)!;
  await expect(
    requestCorrection(
      teacher.context,
      {
        sessionId,
        expectedVersion: 3,
        changes: [{ studentId: f.studentA, status: 'Leave' }],
        reason: 'Unapproved leave correction',
      },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  await reviewLeave(
    admin.context,
    l._id,
    { expectedVersion: 1, decision: 'Approved', reason: 'Review synthetic leave evidence' },
    randomUUID(),
  );
  const c = await requestCorrection(
    teacher.context,
    {
      sessionId,
      expectedVersion: 3,
      changes: [{ studentId: f.studentA, status: 'Leave' }],
      reason: 'Use approved synthetic leave',
    },
    randomUUID(),
  );
  await reviewCorrection(
    admin.context,
    c.id,
    { expectedVersion: 1, decision: 'Approved', reason: 'Independent leave correction' },
    randomUUID(),
  );
  await expect(
    reviewLeave(
      student.context,
      l._id,
      { expectedVersion: 2, decision: 'Cancelled', reason: 'Cancel recorded leave' },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 409 });
});
it('overlapping leave, forged ownership and client self-review are denied', async () => {
  await expect(
    requestLeave(
      student.context,
      {
        personId: f.studentA,
        start: '2026-10-19',
        end: '2026-10-21',
        reason: 'Synthetic overlapping leave',
      },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  await expect(
    requestLeave(
      student.context,
      {
        personId: f.studentB,
        start: '2026-10-22',
        end: '2026-10-23',
        reason: 'Forged profile ownership',
      },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 403 });
  const l = await requestLeave(
    staff.context,
    {
      personId: f.staffId,
      start: '2026-10-22',
      end: '2026-10-23',
      reason: 'Synthetic staff leave',
    },
    randomUUID(),
  );
  await expect(
    reviewLeave(
      staff.context,
      l.id,
      { expectedVersion: 1, decision: 'Approved', reason: 'Self staff leave approval' },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 403 });
  await reviewLeave(
    staff.context,
    l.id,
    { expectedVersion: 1, decision: 'Cancelled', reason: 'Cancel pending own leave' },
    randomUUID(),
  );
});
it('employee attendance requires independent verification and excludes verified absent teachers from replacement', async () => {
  const row = await recordEmployee(
    clerk.context,
    {
      personId: f.teacherB,
      date: '2026-10-19',
      status: 'Absent',
      reason: 'Synthetic employee absence entry',
    },
    randomUUID(),
  );
  await expect(
    verifyEmployee(
      clerk.context,
      row.id,
      { expectedVersion: 1, decision: 'Approved', reason: 'Office self verification' },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 403 });
  await verifyEmployee(
    admin.context,
    row.id,
    { expectedVersion: 1, decision: 'Approved', reason: 'Independent employee absence review' },
    randomUUID(),
  );
  const db = await database();
  expect(
    await db.collection('outboxEvents').countDocuments({
      resourceId: row.id,
      kind: { $in: ['principal-teacher-absence', 'replacement-analysis'] },
    }),
  ).toBe(2);
  expect(
    (
      await availableReplacementTeachers(
        admin.context,
        f.sectionB,
        f.period1,
        '2026-10-19',
        f.subjectId,
      )
    ).candidates.find((c) => c.teacherId === f.teacherB)?.reasons,
  ).toContain('Absent');
});
it('employee corrections preserve the prior verified record until approval', async () => {
  const row = await recordEmployee(
    clerk.context,
    {
      personId: f.staffId,
      date: '2026-10-19',
      status: 'Present',
      reason: 'Synthetic staff office entry',
    },
    randomUUID(),
  );
  await verifyEmployee(
    admin.context,
    row.id,
    { expectedVersion: 1, decision: 'Approved', reason: 'Verify synthetic staff entry' },
    randomUUID(),
  );
  const c = await requestEmployeeCorrection(
    clerk.context,
    row.id,
    { expectedVersion: 2, status: 'NotRecorded', reason: 'Synthetic staff correction request' },
    randomUUID(),
  );
  await reviewEmployeeCorrection(
    admin.context,
    c.id,
    { expectedVersion: 1, decision: 'Approved', reason: 'Independent staff correction' },
    randomUUID(),
  );
  expect((await attendanceView(staff.context)).employees[0]).toMatchObject({
    kind: 'Staff',
    status: 'NotRecorded',
    state: 'Verified',
    version: 3,
  });
  await expect(
    recordEmployee(
      staff.context,
      {
        personId: f.staffId,
        date: '2026-10-18',
        status: 'Present',
        reason: 'Employee self report',
      },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 403 });
});
it('API rejects CSRF, missing confirmation, malformed selectors and hidden actor fields', async () => {
  expect(
    (
      await api('confirm', 'POST', teacher, {
        previewId: preview.id,
        expectedVersion: 1,
        confirm: false,
        reason: 'Unconfirmed mutation',
      })
    ).status,
  ).toBe(400);
  expect((await api('preview', 'POST', teacher, {}, { 'x-csrf-token': 'forged' })).status).toBe(
    403,
  );
  expect(
    (
      await api('preview', 'POST', teacher, {
        occurrenceId: f.lessonId,
        absentCodes: ['Synthetic Alex Example'],
        reason: 'Ambiguous name selector',
      })
    ).status,
  ).toBe(400);
  expect(
    (
      await api('preview', 'POST', teacher, {
        occurrenceId: f.lessonId,
        absentCodes: [],
        reason: 'Actor injection',
        actorId: 'Principal',
      })
    ).status,
  ).toBe(400);
});
it('expired preview cannot partially commit', async () => {
  const db = await database();
  const p = await db.collection<Preview>('attendancePreviews').findOne({ _id: preview.id });
  if (!p) throw Error('Fixture missing');
  await db
    .collection<Preview>('attendancePreviews')
    .updateOne({ _id: p._id }, { $set: { expiresAt: new Date(0) } });
  await expect(
    confirmAttendance(
      teacher.context,
      { previewId: p._id, expectedVersion: 4, confirm: true, reason: 'Expired preview refusal' },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  expect(await db.collection('studentAttendance').countDocuments({ sessionId })).toBe(2);
});
it('changed roster, duplicate roll IDs and revoked scope invalidate a fresh unconfirmed batch', async () => {
  const db = await database();
  const o = await db
    .collection<Occurrence>('scheduleOccurrences')
    .findOne({ versionId: f.headId, assignmentId: f.allocationId });
  if (!o) throw Error('Fixture missing');
  const user = await db
    .collection<{ _id: string; email: string }>('users')
    .findOne({ _id: f.teacherUser });
  const signed = await login(user!.email, (await makeIdentity('Student')).password, randomUUID());
  const s = await createRecord(
    admin.context,
    {
      data: {
        kind: 'Student',
        code: `DEMO-STALE-${f.prefix}`,
        name: 'Synthetic Stale Preview Student',
        source: 'SyntheticLocal',
      },
      reason: 'Synthetic stale roster fixture',
    },
    randomUUID(),
  );
  await enroll(
    admin.context,
    {
      studentId: s.id,
      sectionId: f.sectionA,
      start: '2026-10-01',
      end: '2027-01-01',
      reason: 'Synthetic roster membership',
    },
    randomUUID(),
  );
  await expect(
    previewAttendance(
      signed.context,
      {
        occurrenceId: o._id,
        absentCodes: [`DEMO-STALE-${f.prefix}`, `DEMO-STALE-${f.prefix}`],
        reason: 'Duplicate roll selection',
      },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  const p = await previewAttendance(
    signed.context,
    { occurrenceId: o._id, absentCodes: [], reason: 'Preview before registry correction' },
    randomUUID(),
  );
  const old = await db.collection<RegistryRecord>('registryRecords').findOne({ _id: s.id });
  await updateRecord(
    admin.context,
    s.id,
    {
      data: { ...old!.data, name: 'Synthetic Updated Preview Student' },
      active: true,
      expectedVersion: 1,
      reason: 'Synthetic concurrent roster correction',
    },
    randomUUID(),
  );
  await expect(
    confirmAttendance(
      signed.context,
      { previewId: p.id, expectedVersion: p.version, confirm: true, reason: 'Reject stale roster' },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 409 });
  expect(await db.collection('studentAttendance').countDocuments({ sessionId: p.sessionId })).toBe(
    0,
  );
  await retireAllocation(
    admin.context,
    f.allocationId,
    { expectedVersion: 2, reason: 'Synthetic scope revocation' },
    randomUUID(),
  );
  await expect(
    previewAttendance(
      signed.context,
      { occurrenceId: o._id, absentCodes: [], reason: 'Revoked attendance author' },
      randomUUID(),
    ),
  ).rejects.toMatchObject({ status: 403 });
});
it('unapproved Day policy blocks initial operations and versioned policy changes invalidate previews', async () => {
  const db = await database(),
    before = await db.collection<AttendancePolicy>('attendancePolicies').findOne({ active: true });
  if (!before) throw Error('Fixture missing');
  await updatePolicy(
    admin.context,
    {
      mode: 'Day',
      initialBackdateDays: 7,
      correctionDays: 30,
      futureLeaveDays: 90,
      reason: 'Synthetic daily authority pending',
    },
    randomUUID(),
  );
  try {
    await expect(
      requestLeave(
        staff.context,
        {
          personId: f.staffId,
          start: '2026-10-24',
          end: '2026-10-25',
          reason: 'Policy pending check',
        },
        randomUUID(),
      ),
    ).rejects.toMatchObject({ code: 'POLICY_PENDING' });
  } finally {
    await updatePolicy(
      admin.context,
      {
        mode: before.mode,
        initialBackdateDays: before.initialBackdateDays,
        correctionDays: before.correctionDays,
        futureLeaveDays: before.futureLeaveDays,
        reason: 'Restore synthetic local policy',
      },
      randomUUID(),
    );
  }
});
