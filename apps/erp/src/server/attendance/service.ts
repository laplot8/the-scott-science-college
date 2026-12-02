import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { AppError } from '../http';
import { database, write, change, type Store, type Tx } from '../registry/store';
import { actor, authorize, idSchema, localDate } from '../identity/policy';
import { digest, encrypt, decrypt } from '../identity/crypto';
import { SCHOOL, type Context } from '../identity/types';
import { liveLesson, ownPerson } from '../academic';
import { type Enrollment, type RegistryRecord } from '../registry/schema';
import { addDays, type Occurrence, type Timetable } from '../scheduling/schema';
import {
  policyInput,
  previewInput,
  confirmInput,
  leaveInput,
  reviewInput,
  employeeInput,
  correctionInput,
  statusCounts,
  type Status,
  type AttendancePolicy,
  type AttendanceSession,
  type StudentAttendance,
  type Preview,
  type LeaveRequest,
  type EmployeeAttendance,
  type Correction,
  type EmployeeCorrection,
} from './schema';
function conflict(message: string): never {
  throw new AppError('ATTENDANCE_CONFLICT', 409, message);
}
async function policy(db: Store, tx?: Tx) {
  const p = await db
    .collection<AttendancePolicy>('attendancePolicies')
    .findOne({ schoolId: SCHOOL, active: true }, { session: tx });
  if (!p || !p.syntheticOnly)
    throw new AppError(
      'POLICY_PENDING',
      409,
      'Approved live policy is unavailable; only explicit synthetic local policy is supported.',
    );
  if (p.mode !== 'Period')
    throw new AppError(
      'POLICY_PENDING',
      409,
      'Daily attendance authority/aggregation is unapproved. Configure the synthetic Period mode for local exercises.',
    );
  return p;
}
function backdate(date: string, days: number) {
  if (date > localDate() || date < addDays(localDate(), -days))
    conflict(
      `Synthetic policy permits dates from ${addDays(localDate(), -days)} through ${localDate()}.`,
    );
}
async function approvedLeave(db: Store, personId: string, date: string, tx?: Tx) {
  return db
    .collection<LeaveRequest>('leaveRequests')
    .findOne(
      { schoolId: SCHOOL, personId, state: 'Approved', start: { $lte: date }, end: { $gt: date } },
      { session: tx },
    );
}
async function sessionResource(db: Store, id: string, tx?: Tx) {
  const s = await db
    .collection<AttendanceSession>('attendanceSessions')
    .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
  if (!s) throw new AppError('NOT_FOUND', 404);
  return { s, ...(await liveLesson(db, s.occurrenceId, tx)) };
}
async function batchRows(db: Store, o: Occurrence, absentCodes: string[], tx?: Tx) {
  if (new Set(absentCodes).size !== absentCodes.length)
    conflict('Duplicate roll identifiers; names are not accepted as roll numbers.');
  const enrollments = await db
    .collection<Enrollment>('enrollments')
    .find(
      { schoolId: SCHOOL, sectionId: o.sectionId, start: { $lte: o.date }, end: { $gt: o.date } },
      { session: tx },
    )
    .sort({ studentId: 1 })
    .limit(201)
    .toArray();
  if (enrollments.length > 200) conflict('Local attendance roster limit is200.');
  const people = await db
    .collection<RegistryRecord>('registryRecords')
    .find(
      {
        schoolId: SCHOOL,
        active: true,
        'data.kind': 'Student',
        _id: { $in: enrollments.map((e) => e.studentId) },
      },
      { session: tx },
    )
    .sort({ 'data.code': 1 })
    .toArray();
  if (
    !people.length ||
    people.length !== enrollments.length ||
    new Set(enrollments.map((e) => e.studentId)).size !== enrollments.length
  )
    conflict(
      'Roster is empty, duplicated or contains inactive students. Resolve registry relationships first.',
    );
  if (absentCodes.some((c) => !people.some((p) => p.data.code === c)))
    conflict('An absent roll number is not in this dated eligible roster.');
  const rows = [];
  const versions = [];
  for (const p of people) {
    const e = enrollments.find((e) => e.studentId === p._id)!,
      leave = await approvedLeave(db, p._id, o.date, tx);
    if (leave && absentCodes.includes(p.data.code))
      conflict('Approved leave cannot be silently overwritten as Absent.');
    rows.push({
      studentId: p._id,
      ...('userId' in p.data && p.data.userId ? { ownerId: p.data.userId } : {}),
      code: p.data.code,
      name: p.data.name,
      enrollmentId: e._id,
      status: (leave
        ? 'Leave'
        : absentCodes.includes(p.data.code)
          ? 'Absent'
          : 'Present') as Status,
      ...(leave ? { leaveId: leave._id } : {}),
    });
    versions.push([p._id, p.version, e._id, e.version, leave?._id, leave?.version]);
  }
  return {
    rows,
    fingerprint: digest(JSON.stringify([o.versionId, o.assignmentId, versions, absentCodes])),
  };
}
export async function attendanceRoster(context: Context, rawId: unknown) {
  const occurrenceId = idSchema.parse(rawId);
  const db = await database();
  const { o, resource } = await liveLesson(db, occurrenceId);
  const { user } = await authorize(context, 'attendance.take', resource, { db });
  assignedTeacher(user._id, o);
  const p = await policy(db);
  backdate(o.date, p.initialBackdateDays);
  const session = await db
    .collection<AttendanceSession>('attendanceSessions')
    .findOne({ schoolId: SCHOOL, occurrenceId, state: 'Locked' });
  if (session) conflict('Attendance is locked. Request a correction to change it.');
  const { rows } = await batchRows(db, o, []);
  return rows.map(({ studentId, code, name, status }) => ({ studentId, code, name, status }));
}

function assignedTeacher(userId: string, lesson: Occurrence) {
  if (userId !== lesson.teacherUserId)
    throw new AppError(
      'TEACHER_AUTHOR_REQUIRED',
      403,
      'Only this lesson’s assigned teacher can originate its attendance.',
    );
}

export async function previewAttendance(context: Context, raw: unknown, key: string) {
  const input = previewInput.parse(raw);
  return write(
    context,
    'attendance.take',
    key,
    { operation: 'attendance.preview', ...input },
    async (db, tx, by) => {
      const p = await policy(db, tx),
        { o } = await liveLesson(db, input.occurrenceId, tx);
      backdate(o.date, p.initialBackdateDays);
      let s = await db
        .collection<AttendanceSession>('attendanceSessions')
        .findOne({ schoolId: SCHOOL, occurrenceId: o._id }, { session: tx });
      if (!s) {
        s = {
          _id: randomUUID(),
          schoolId: SCHOOL,
          occurrenceId: o._id,
          sectionId: o.sectionId,
          subjectId: o.subjectId,
          date: o.date,
          teacherUserId: o.teacherUserId,
          policyId: p._id,
          state: 'Open',
          version: 1,
          roster: [],
        };
        await db.collection<AttendanceSession>('attendanceSessions').insertOne(s, { session: tx });
      }
      if (s.state !== 'Open')
        conflict('Attendance is locked. Request an independently reviewed correction.');
      assignedTeacher(by, o);
      const resolved = await batchRows(db, o, input.absentCodes, tx),
        id = randomUUID();
      const row: Preview = {
        _id: id,
        schoolId: SCHOOL,
        sessionId: s._id,
        actorId: by,
        tokenHash: context.tokenHash,
        policyId: p._id,
        expectedVersion: s.version,
        ...resolved,
        absentCodes: input.absentCodes,
        expiresAt: new Date(Date.now() + 10 * 60000),
      };
      await db.collection<Preview>('attendancePreviews').insertOne(row, { session: tx });
      return {
        id,
        version: s.version,
        sessionId: s._id,
        sourceHash: row.fingerprint,
        policyId: p._id,
        rows: row.rows.map(({ ownerId, ...r }) => {
          void ownerId;
          return r;
        }),
        counts: statusCounts(row.rows),
        expiresAt: row.expiresAt.toISOString(),
      };
    },
    async (db, tx) => (await liveLesson(db, input.occurrenceId, tx)).resource,
  );
}
async function event(
  db: Store,
  tx: Tx,
  kind: string,
  resourceId: string,
  revision: number,
  extra: Record<string, unknown> = {},
) {
  const id = digest(`${kind}:${resourceId}:${revision}`);
  await db.collection('outboxEvents').updateOne(
    { id },
    {
      $setOnInsert: {
        id,
        kind,
        resourceId,
        revision,
        state: kind === 'guardian-absence' ? 'BlockedConfiguration' : 'PendingInternal',
        attempt: 0,
        createdAt: new Date(),
        ...extra,
      },
    },
    { upsert: true, session: tx },
  );
}
export async function confirmAttendance(context: Context, raw: unknown, key: string) {
  const input = confirmInput.parse(raw);
  return write(
    context,
    'attendance.take',
    key,
    { operation: 'attendance.confirm', ...input },
    async (db, tx, by) => {
      const preview = await db
        .collection<Preview>('attendancePreviews')
        .findOne(
          { _id: input.previewId, schoolId: SCHOOL, actorId: by, tokenHash: context.tokenHash },
          { session: tx },
        );
      if (!preview || preview.expiresAt <= new Date())
        conflict('Preview is missing, belongs to another session or expired. Preview again.');
      const { s, o } = await sessionResource(db, preview.sessionId, tx),
        p = await policy(db, tx);
      if (
        s.state !== 'Open' ||
        s.version !== input.expectedVersion ||
        preview.expectedVersion !== s.version ||
        preview.consumedAt ||
        p._id !== preview.policyId ||
        by !== o.teacherUserId
      )
        conflict('Session/policy/version changed or already locked.');
      backdate(s.date, p.initialBackdateDays);
      const resolved = await batchRows(db, o, preview.absentCodes, tx);
      if (resolved.fingerprint !== preview.fingerprint)
        conflict('Roster or approved leave changed after preview. Review again.');
      const records: StudentAttendance[] = resolved.rows.map((r) => ({
        _id: randomUUID(),
        schoolId: SCHOOL,
        sessionId: s._id,
        studentId: r.studentId,
        ...(r.ownerId ? { ownerId: r.ownerId } : {}),
        status: r.status,
        ...(r.leaveId ? { leaveId: r.leaveId } : {}),
        version: 1,
        recordedAt: new Date(),
      }));
      await db
        .collection<StudentAttendance>('studentAttendance')
        .insertMany(records, { session: tx });
      const next: AttendanceSession = {
        ...s,
        policyId: p._id,
        state: 'Locked',
        version: s.version + 1,
        roster: resolved.rows.map(({ studentId, code, name, enrollmentId }) => ({
          studentId,
          code,
          name,
          enrollmentId,
        })),
        confirmedBy: by,
        confirmedAt: new Date(),
      };
      await db
        .collection<AttendanceSession>('attendanceSessions')
        .replaceOne({ _id: s._id, version: s.version }, next, { session: tx });
      await db
        .collection<Preview>('attendancePreviews')
        .updateOne({ _id: preview._id }, { $set: { consumedAt: new Date() } }, { session: tx });
      await change(db, tx, by, s._id, input.reason, s, { ...next, records });
      for (const r of records)
        if (r.status === 'Absent')
          await event(db, tx, 'guardian-absence', r._id, r.version, {
            sessionId: s._id,
            studentId: r.studentId,
          });
      return {
        id: s._id,
        version: next.version,
        counts: statusCounts(records),
        locked: true,
        guardianDelivery: 'BlockedConfiguration',
      };
    },
    async (db, tx) => {
      const p = await db
        .collection<Preview>('attendancePreviews')
        .findOne({ _id: input.previewId, schoolId: SCHOOL }, { session: tx });
      if (!p) throw new AppError('NOT_FOUND', 404);
      return (await sessionResource(db, p.sessionId, tx)).resource;
    },
  );
}
export async function requestLeave(context: Context, raw: unknown, key: string) {
  const input = leaveInput.parse(raw);
  return write(
    context,
    'leave.request',
    key,
    { operation: 'leave.request', ...input },
    async (db, tx, by) => {
      const { rows } = await ownPerson(db, context, tx),
        person = rows.find((r) => r._id === input.personId);
      if (!person || !['Student', 'Teacher', 'Staff'].includes(person.data.kind))
        throw new AppError('FORBIDDEN', 403);
      const p = await policy(db, tx);
      if (
        input.start >= input.end ||
        input.end > addDays(input.start, 31) ||
        input.start < addDays(localDate(), -p.correctionDays) ||
        input.end > addDays(localDate(), p.futureLeaveDays)
      )
        conflict('Leave interval exceeds the explicit synthetic policy window.');
      if (
        await db.collection<LeaveRequest>('leaveRequests').findOne(
          {
            schoolId: SCHOOL,
            personId: person._id,
            state: { $in: ['Pending', 'Approved'] },
            start: { $lt: input.end },
            end: { $gt: input.start },
          },
          { session: tx },
        )
      )
        conflict('Overlapping pending or approved leave exists.');
      const row: LeaveRequest = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        personId: person._id,
        personKind: person.data.kind as LeaveRequest['personKind'],
        ownerId: by,
        start: input.start,
        end: input.end,
        reasonEncrypted: encrypt(input.reason),
        evidenceEncrypted: encrypt(input.evidence),
        state: 'Pending',
        version: 1,
        createdAt: new Date(),
      };
      await db.collection<LeaveRequest>('leaveRequests').insertOne(row, { session: tx });
      await change(db, tx, by, row._id, 'Synthetic leave requested', null, row);
      return { id: row._id, version: 1 };
    },
    async (db, tx) => ({
      _id: input.personId,
      schoolId: SCHOOL,
      ownerId: (await actor(context, db, tx)).user._id,
    }),
  );
}
export async function reviewLeave(context: Context, id: string, raw: unknown, key: string) {
  idSchema.parse(id);
  const input = reviewInput.parse(raw);
  const action = input.decision === 'Cancelled' ? 'leave.request' : 'leave.review';
  return write(
    context,
    action,
    key,
    { operation: 'leave.review', id, ...input },
    async (db, tx, by) => {
      const old = await db
        .collection<LeaveRequest>('leaveRequests')
        .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
      if (!old) throw new AppError('NOT_FOUND', 404);
      if (old.version !== input.expectedVersion) conflict('Leave changed. Reload.');
      if (input.decision === 'Cancelled') {
        if (old.ownerId !== by) throw new AppError('FORBIDDEN', 403);
        if (!['Pending', 'Approved'].includes(old.state))
          conflict('Leave cannot be cancelled from this state.');
        if (
          (await db
            .collection<StudentAttendance>('studentAttendance')
            .findOne({ schoolId: SCHOOL, leaveId: id }, { session: tx })) ||
          (await db
            .collection<EmployeeAttendance>('employeeAttendance')
            .findOne({ schoolId: SCHOOL, leaveId: id, state: 'Verified' }, { session: tx }))
        )
          conflict('Recorded Leave requires a reviewed attendance correction before cancellation.');
      } else {
        if (old.ownerId === by) throw new AppError('SELF_APPROVAL_DENIED', 403);
        if (old.state !== 'Pending') conflict('Only Pending leave can be reviewed.');
      }
      const next = {
        ...old,
        state: input.decision,
        version: old.version + 1,
        reviewerId: by,
        reviewedAt: new Date(),
      };
      await db
        .collection<LeaveRequest>('leaveRequests')
        .replaceOne({ _id: id, version: old.version }, next, { session: tx });
      await change(db, tx, by, id, input.reason, old, next);
      return { id, version: next.version };
    },
    async (db, tx) => {
      const r = await db
        .collection<LeaveRequest>('leaveRequests')
        .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
      return { _id: id, schoolId: SCHOOL, ownerId: r?.ownerId };
    },
  );
}
export async function recordEmployee(context: Context, raw: unknown, key: string) {
  const input = employeeInput.parse(raw);
  return write(
    context,
    'attendance.employee.record',
    key,
    { operation: 'employee.record', ...input },
    async (db, tx, by) => {
      const person = await db.collection<RegistryRecord>('registryRecords').findOne(
        {
          _id: input.personId,
          schoolId: SCHOOL,
          active: true,
          'data.kind': { $in: ['Teacher', 'Staff'] },
        },
        { session: tx },
      );
      if (!person || !('userId' in person.data) || !person.data.userId)
        conflict('An active linked Teacher/Staff profile is required.');
      if (person.data.userId === by)
        throw new AppError(
          'SELF_VERIFICATION_DENIED',
          403,
          'Employee attendance must be recorded by another authorized office account.',
        );
      const p = await policy(db, tx);
      backdate(input.date, p.initialBackdateDays);
      const leave = await approvedLeave(db, person._id, input.date, tx);
      if (input.status === 'Leave' && !leave)
        conflict('Leave status requires approved leave for this employee/date.');
      const row: EmployeeAttendance = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        personId: person._id,
        ownerId: person.data.userId,
        kind: person.data.kind as 'Teacher' | 'Staff',
        date: input.date,
        status: input.status,
        ...(input.status === 'Leave' ? { leaveId: leave!._id } : {}),
        state: 'PendingVerification',
        version: 1,
        submittedBy: by,
        createdAt: new Date(),
      };
      await db.collection<EmployeeAttendance>('employeeAttendance').insertOne(row, { session: tx });
      await change(db, tx, by, row._id, input.reason, null, row);
      return { id: row._id, version: 1 };
    },
  );
}
export async function verifyEmployee(context: Context, id: string, raw: unknown, key: string) {
  idSchema.parse(id);
  const input = reviewInput
    .omit({ decision: true })
    .extend({ decision: z.enum(['Approved', 'Rejected']) })
    .parse(raw);
  return write(
    context,
    'attendance.employee.verify',
    key,
    { operation: 'employee.verify', id, ...input },
    async (db, tx, by) => {
      const old = await db
        .collection<EmployeeAttendance>('employeeAttendance')
        .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
      if (!old) throw new AppError('NOT_FOUND', 404);
      if (old.ownerId === by || old.submittedBy === by)
        throw new AppError('SELF_VERIFICATION_DENIED', 403);
      if (old.state !== 'PendingVerification' || old.version !== input.expectedVersion)
        conflict('Employee record changed. Reload.');
      const p = await policy(db, tx);
      backdate(old.date, p.correctionDays);
      if (old.status === 'Leave' && !(await approvedLeave(db, old.personId, old.date, tx)))
        conflict('Approved leave no longer exists.');
      const next = {
        ...old,
        state: input.decision === 'Approved' ? ('Verified' as const) : ('Rejected' as const),
        version: old.version + 1,
        verifiedBy: by,
      };
      await db
        .collection<EmployeeAttendance>('employeeAttendance')
        .replaceOne({ _id: id, version: old.version }, next, { session: tx });
      await change(db, tx, by, id, input.reason, old, next);
      if (next.state === 'Verified' && next.kind === 'Teacher' && next.status === 'Absent') {
        await event(db, tx, 'principal-teacher-absence', id, next.version, {
          personId: old.personId,
          date: old.date,
        });
        await event(db, tx, 'replacement-analysis', id, next.version, {
          personId: old.personId,
          date: old.date,
        });
      }
      return { id, version: next.version };
    },
  );
}
export async function requestCorrection(context: Context, raw: unknown, key: string) {
  const input = correctionInput.parse(raw);
  return write(
    context,
    'attendance.correct.request',
    key,
    { operation: 'attendance.correction', ...input },
    async (db, tx, by) => {
      const { s } = await sessionResource(db, input.sessionId, tx),
        p = await policy(db, tx);
      backdate(s.date, p.correctionDays);
      if (s.state !== 'Locked' || s.version !== input.expectedVersion)
        conflict('Correction requires the current locked session version.');
      if (s.teacherUserId !== by) throw new AppError('TEACHER_AUTHOR_REQUIRED', 403);
      if (
        new Set(input.changes.map((c) => c.studentId)).size !== input.changes.length ||
        input.changes.some((c) => !s.roster.some((r) => r.studentId === c.studentId))
      )
        conflict('Duplicate or unknown correction student.');
      const changes = [];
      for (const c of input.changes) {
        const leave = await approvedLeave(db, c.studentId, s.date, tx);
        if (c.status === 'Leave' && !leave)
          conflict('Leave correction requires current approved leave.');
        changes.push({ ...c, ...(c.status === 'Leave' ? { leaveId: leave!._id } : {}) });
      }
      const row: Correction = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        sessionId: s._id,
        proposerId: by,
        expectedSessionVersion: s.version,
        changes,
        reasonEncrypted: encrypt(input.reason),
        state: 'Pending',
        version: 1,
        createdAt: new Date(),
      };
      await db.collection<Correction>('attendanceCorrections').insertOne(row, { session: tx });
      await change(db, tx, by, row._id, 'Synthetic correction requested', null, row);
      return { id: row._id, version: 1 };
    },
    async (db, tx) => (await sessionResource(db, input.sessionId, tx)).resource,
  );
}
export async function reviewCorrection(context: Context, id: string, raw: unknown, key: string) {
  idSchema.parse(id);
  const input = reviewInput
    .omit({ decision: true })
    .extend({ decision: z.enum(['Approved', 'Rejected']) })
    .parse(raw);
  return write(
    context,
    'attendance.correct.review',
    key,
    { operation: 'correction.review', id, ...input },
    async (db, tx, by) => {
      const old = await db
        .collection<Correction>('attendanceCorrections')
        .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
      if (!old) throw new AppError('NOT_FOUND', 404);
      if (old.proposerId === by) throw new AppError('SELF_APPROVAL_DENIED', 403);
      if (old.version !== input.expectedVersion || old.state !== 'Pending')
        conflict('Correction already reviewed or changed.');
      const s = await db
        .collection<AttendanceSession>('attendanceSessions')
        .findOne({ _id: old.sessionId, schoolId: SCHOOL }, { session: tx });
      if (!s || s.version !== old.expectedSessionVersion)
        conflict('Attendance changed since the correction request.');
      const p = await policy(db, tx);
      backdate(s.date, p.correctionDays);
      if (input.decision === 'Approved') {
        for (const c of old.changes) {
          if (c.status === 'Leave' && !(await approvedLeave(db, c.studentId, s.date, tx)))
            conflict('Approved leave no longer covers this correction.');
          const before = await db
            .collection<StudentAttendance>('studentAttendance')
            .findOne(
              { sessionId: s._id, studentId: c.studentId, schoolId: SCHOOL },
              { session: tx },
            );
          if (!before) conflict('Correction roster row no longer exists.');
          const after = {
            ...before,
            status: c.status,
            version: before.version + 1,
            ...(c.status === 'Leave' ? { leaveId: c.leaveId } : {}),
          };
          if (c.status !== 'Leave') delete after.leaveId;
          await db
            .collection<StudentAttendance>('studentAttendance')
            .replaceOne({ _id: before._id, version: before.version }, after, { session: tx });
          await change(db, tx, by, before._id, input.reason, before, after);
          if (after.status === 'Absent' && before.status !== 'Absent')
            await event(db, tx, 'guardian-absence', after._id, after.version, {
              sessionId: s._id,
              studentId: after.studentId,
            });
        }
        await db
          .collection<AttendanceSession>('attendanceSessions')
          .updateOne({ _id: s._id, version: s.version }, { $inc: { version: 1 } }, { session: tx });
      }
      const next = { ...old, state: input.decision, version: old.version + 1, reviewerId: by };
      await db
        .collection<Correction>('attendanceCorrections')
        .replaceOne({ _id: id, version: old.version }, next, { session: tx });
      await change(db, tx, by, id, input.reason, old, next);
      return { id, version: next.version };
    },
  );
}
export async function updatePolicy(context: Context, raw: unknown, key: string) {
  const input = policyInput.parse(raw);
  return write(
    context,
    'attendance.policy',
    key,
    { operation: 'attendance.policy', ...input },
    async (db, tx, by) => {
      const old = await db
        .collection<AttendancePolicy>('attendancePolicies')
        .findOne({ schoolId: SCHOOL, active: true }, { session: tx });
      const next: AttendancePolicy = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        version: (old?.version ?? 0) + 1,
        active: true,
        syntheticOnly: true,
        mode: input.mode,
        initialBackdateDays: input.initialBackdateDays,
        correctionDays: input.correctionDays,
        futureLeaveDays: input.futureLeaveDays,
        createdAt: new Date(),
      };
      if (old)
        await db
          .collection<AttendancePolicy>('attendancePolicies')
          .updateOne({ _id: old._id }, { $set: { active: false } }, { session: tx });
      await db.collection<AttendancePolicy>('attendancePolicies').insertOne(next, { session: tx });
      await change(db, tx, by, next._id, input.reason, old, next);
      return { id: next._id, version: next.version };
    },
  );
}
export async function attendanceView(context: Context) {
  const db = await database(),
    a = await actor(context),
    full = a.assignments.some((r) =>
      r.grants.some((g) => g.action === 'attendance.monitor' && g.scope === 'school'),
    );
  await authorize(context, 'attendance.read', {
    _id: a.user._id,
    schoolId: SCHOOL,
    ownerId: a.user._id,
  });
  const persons = (await ownPerson(db, context)).rows;
  let studentRows = await db
    .collection<StudentAttendance>('studentAttendance')
    .find({
      schoolId: SCHOOL,
      ...(full
        ? {}
        : {
            studentId: { $in: persons.filter((p) => p.data.kind === 'Student').map((p) => p._id) },
          }),
    })
    .sort({ recordedAt: -1 })
    .limit(100)
    .toArray();
  let sessions = await db
    .collection<AttendanceSession>('attendanceSessions')
    .find({
      schoolId: SCHOOL,
      ...(full
        ? {}
        : {
            $or: [
              { _id: { $in: studentRows.map((r) => r.sessionId) } },
              { teacherUserId: a.user._id },
            ],
          }),
    })
    .sort({ date: -1, createdAt: -1 })
    .limit(100)
    .toArray();
  if (!full) {
    const safe: AttendanceSession[] = [];
    for (const s of sessions) {
      if (persons.some((p) => s.roster.some((r) => r.studentId === p._id))) {
        safe.push(s);
        continue;
      }
      try {
        const ctx = await liveLesson(db, s.occurrenceId);
        await authorize(context, 'attendance.take', ctx.resource);
        if (s.teacherUserId === a.user._id) safe.push(s);
      } catch (e) {
        if (!(e instanceof AppError)) throw e;
      }
    }
    sessions = safe;
    const teacherSessions = sessions
      .filter((s) => s.teacherUserId === a.user._id)
      .map((s) => s._id);
    if (teacherSessions.length)
      studentRows = [
        ...studentRows,
        ...(await db
          .collection<StudentAttendance>('studentAttendance')
          .find({ schoolId: SCHOOL, sessionId: { $in: teacherSessions } })
          .limit(1000)
          .toArray()),
      ];
  }
  const office = a.assignments.some((r) =>
    r.grants.some((g) => g.action === 'attendance.employee.record'),
  );
  const employees = await db
    .collection<EmployeeAttendance>('employeeAttendance')
    .find({
      schoolId: SCHOOL,
      ...(full
        ? {}
        : office
          ? { $or: [{ ownerId: a.user._id }, { submittedBy: a.user._id }] }
          : { ownerId: a.user._id }),
    })
    .sort({ date: -1, createdAt: -1 })
    .limit(100)
    .toArray();
  const leaves = await db
    .collection<LeaveRequest>('leaveRequests')
    .find({ schoolId: SCHOOL, ...(full ? {} : { ownerId: a.user._id }) })
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();
  const corrections = await db
    .collection<Correction>('attendanceCorrections')
    .find({ schoolId: SCHOOL, ...(full ? {} : { proposerId: a.user._id }) })
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();
  const exposedSessions = sessions.map((s) => ({
    ...s,
    roster:
      full || s.teacherUserId === a.user._id
        ? s.roster
        : s.roster.filter((r) => persons.some((p) => p._id === r.studentId)),
  }));
  const vs = await db
    .collection<Timetable>('timetableVersions')
    .find({ schoolId: SCHOOL, state: 'Published' })
    .toArray();
  let lessons = await db
    .collection<Occurrence>('scheduleOccurrences')
    .find({
      schoolId: SCHOOL,
      versionId: { $in: vs.map((v) => v._id) },
      ...(full ? {} : { teacherUserId: a.user._id }),
    })
    .sort({ date: -1, createdAt: -1 })
    .limit(100)
    .toArray();
  if (!full) {
    const safe: Occurrence[] = [];
    for (const o of lessons) {
      try {
        const ctx = await liveLesson(db, o._id);
        await authorize(context, 'attendance.take', ctx.resource);
        safe.push(o);
      } catch (e) {
        if (!(e instanceof AppError)) throw e;
      }
    }
    lessons = safe;
  }
  const employeeCorrections = await db
    .collection<EmployeeCorrection>('employeeCorrections')
    .find({
      schoolId: SCHOOL,
      ...(full ? {} : { $or: [{ ownerId: a.user._id }, { proposerId: a.user._id }] }),
    })
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();
  const employeePersonIds = [...new Set(employees.map((e) => e.personId))];
  const names =
    full ||
    a.assignments.some((r) => r.grants.some((g) => g.action === 'attendance.employee.record'))
      ? await db
          .collection<RegistryRecord>('registryRecords')
          .find({
            schoolId: SCHOOL,
            active: true,
            $or: [
              { 'data.kind': { $in: ['Teacher', 'Staff'] } },
              { _id: { $in: employeePersonIds } },
            ],
          })
          .sort({ createdAt: -1 })
          .limit(200)
          .toArray()
      : await db
          .collection<RegistryRecord>('registryRecords')
          .find({ schoolId: SCHOOL, active: true, _id: { $in: employeePersonIds } })
          .toArray();
  const currentPolicy = await db
    .collection<AttendancePolicy>('attendancePolicies')
    .findOne({ schoolId: SCHOOL, active: true });
  const events = full
    ? await db
        .collection('outboxEvents')
        .find({
          kind: { $in: ['guardian-absence', 'principal-teacher-absence', 'replacement-analysis'] },
        })
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray()
    : [];
  return {
    policy: currentPolicy,
    people: persons.map((p) => ({ id: p._id, kind: p.data.kind, name: p.data.name })),
    employeeChoices: names.map((p) => ({ id: p._id, kind: p.data.kind, name: p.data.name })),
    lessons: lessons.map((o) => ({
      id: o._id,
      date: o.date,
      section: o.sectionName,
      subject: o.subjectName,
      teacher: o.teacherName,
    })),
    sessions: exposedSessions,
    studentRows,
    employees,
    employeeCorrections: employeeCorrections.map(({ reasonEncrypted, ...r }) => ({
      ...r,
      reason: decrypt(reasonEncrypted),
    })),
    leaves: leaves.map(({ reasonEncrypted, evidenceEncrypted, ...l }) => ({
      ...l,
      reason: decrypt(reasonEncrypted),
      evidence: decrypt(evidenceEncrypted),
    })),
    corrections: corrections.map(({ reasonEncrypted, ...c }) => ({
      ...c,
      reason: decrypt(reasonEncrypted),
    })),
    events: events.map((e) => ({
      id: String(e.id),
      kind: String(e.kind),
      state: String(e.state),
      resourceId: String(e.resourceId),
    })),
  };
}
export async function requestEmployeeCorrection(
  context: Context,
  id: string,
  raw: unknown,
  key: string,
) {
  idSchema.parse(id);
  const input = z
    .object({
      expectedVersion: z.number().int().positive(),
      status: z.enum(['Present', 'Absent', 'Leave', 'NotRecorded']),
      reason: z.string().min(5).max(300),
    })
    .strict()
    .parse(raw);
  return write(
    context,
    'attendance.employee.record',
    key,
    { operation: 'employee.correction', id, ...input },
    async (db, tx, by) => {
      const old = await db
        .collection<EmployeeAttendance>('employeeAttendance')
        .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
      if (!old) throw new AppError('NOT_FOUND', 404);
      if (old.ownerId === by) throw new AppError('SELF_VERIFICATION_DENIED', 403);
      if (old.state !== 'Verified' || old.version !== input.expectedVersion)
        conflict('A current verified employee record is required.');
      const p = await policy(db, tx);
      backdate(old.date, p.correctionDays);
      if (input.status === 'Leave' && !(await approvedLeave(db, old.personId, old.date, tx)))
        conflict('Approved leave required.');
      const row: EmployeeCorrection = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        employeeId: id,
        proposerId: by,
        ownerId: old.ownerId,
        expectedVersion: old.version,
        status: input.status,
        state: 'Pending',
        version: 1,
        reasonEncrypted: encrypt(input.reason),
        createdAt: new Date(),
      };
      await db
        .collection<EmployeeCorrection>('employeeCorrections')
        .insertOne(row, { session: tx });
      await change(db, tx, by, row._id, 'Employee correction requested', null, row);
      return { id: row._id, version: 1 };
    },
  );
}
export async function reviewEmployeeCorrection(
  context: Context,
  id: string,
  raw: unknown,
  key: string,
) {
  idSchema.parse(id);
  const input = reviewInput
    .omit({ decision: true })
    .extend({ decision: z.enum(['Approved', 'Rejected']) })
    .parse(raw);
  return write(
    context,
    'attendance.employee.verify',
    key,
    { operation: 'employee.correction.review', id, ...input },
    async (db, tx, by) => {
      const c = await db
        .collection<EmployeeCorrection>('employeeCorrections')
        .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
      if (!c) throw new AppError('NOT_FOUND', 404);
      if (c.proposerId === by || c.ownerId === by)
        throw new AppError('SELF_VERIFICATION_DENIED', 403);
      if (c.version !== input.expectedVersion || c.state !== 'Pending')
        conflict('Correction changed.');
      const old = await db
        .collection<EmployeeAttendance>('employeeAttendance')
        .findOne({ _id: c.employeeId, schoolId: SCHOOL }, { session: tx });
      if (!old || old.version !== c.expectedVersion || old.state !== 'Verified')
        conflict('Employee attendance changed.');
      const p = await policy(db, tx);
      backdate(old.date, p.correctionDays);
      if (input.decision === 'Approved') {
        const leave = await approvedLeave(db, old.personId, old.date, tx);
        if (c.status === 'Leave' && !leave) conflict('Approved leave no longer exists.');
        const next = {
          ...old,
          status: c.status,
          version: old.version + 1,
          ...(c.status === 'Leave' ? { leaveId: leave!._id } : {}),
        };
        if (c.status !== 'Leave') delete next.leaveId;
        await db
          .collection<EmployeeAttendance>('employeeAttendance')
          .replaceOne({ _id: old._id, version: old.version }, next, { session: tx });
        await change(db, tx, by, old._id, input.reason, old, next);
        if (next.kind === 'Teacher' && next.status === 'Absent' && old.status !== 'Absent') {
          await event(db, tx, 'principal-teacher-absence', old._id, next.version, {
            personId: old.personId,
            date: old.date,
          });
          await event(db, tx, 'replacement-analysis', old._id, next.version, {
            personId: old.personId,
            date: old.date,
          });
        }
      }
      const next = { ...c, state: input.decision, version: c.version + 1 };
      await db
        .collection<EmployeeCorrection>('employeeCorrections')
        .replaceOne({ _id: id, version: c.version }, next, { session: tx });
      await change(db, tx, by, id, input.reason, c, next);
      return { id, version: next.version };
    },
  );
}
export { policy };
