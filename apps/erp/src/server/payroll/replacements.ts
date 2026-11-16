import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { database, write, change, reference, type Store, type Tx } from '../registry/store';
import { SCHOOL, type Context, type User, type RoleAssignment } from '../identity/types';
import { actor, authorize, localDate } from '../identity/policy';
import { liveLesson } from '../academic';
import type { EmployeeAttendance, LeaveRequest } from '../attendance/schema';
import type { Occurrence, Timetable, Setting } from '../scheduling/schema';
import type { Notification } from '../communications/schema';
import { AppError } from '../http';
import {
  replacementInput,
  claimInput,
  transitionInput,
  type ExtraLecture,
  type ExtraVerification,
} from './schema';
import { conflict } from './service';
async function source(db: Store, absenceId: string, occurrenceId: string, tx?: Tx) {
  const absence = await db
    .collection<EmployeeAttendance>('employeeAttendance')
    .findOne(
      { _id: absenceId, schoolId: SCHOOL, kind: 'Teacher', state: 'Verified', status: 'Absent' },
      { session: tx },
    );
  const { o } = await liveLesson(db, occurrenceId, tx);
  if (!absence || absence.personId !== o.teacherId || absence.date !== o.date)
    conflict('A verified teacher absence must match the affected current lesson.');
  return { absence, o };
}
async function eligible(db: Store, teacherId: string, o: Occurrence, tx?: Tx, excluding?: string) {
  const t = await reference(db, teacherId, 'Teacher', tx);
  if (
    t.data.kind !== 'Teacher' ||
    !t.data.eligibilityVerified ||
    !t.data.eligibleSubjectIds.includes(o.subjectId) ||
    !t.data.userId ||
    teacherId === o.teacherId
  )
    conflict('Select a different verified eligible teacher.');
  const ownerId = t.data.userId,
    now = new Date();
  const user = await db
    .collection<User>('users')
    .findOne({ _id: ownerId, schoolId: SCHOOL, enabled: true }, { session: tx });
  const role = await db.collection<RoleAssignment>('roleAssignments').findOne(
    {
      schoolId: SCHOOL,
      userId: ownerId,
      roleId: 'Teacher',
      enabled: true,
      validFrom: { $lte: now },
      validUntil: { $gt: now },
    },
    { session: tx },
  );
  const def = await db
    .collection<{ _id: string; enabled: boolean }>('roles')
    .findOne({ _id: 'Teacher', enabled: true }, { session: tx });
  if (!user || !role || !def) conflict('Teacher account/role is inactive.');
  const qualification = await db.collection<Setting>('scheduleSettings').findOne(
    {
      schoolId: SCHOOL,
      active: true,
      'data.kind': 'TeacherEligibility',
      'data.teacherId': teacherId,
      'data.subjectId': o.subjectId,
      'data.verified': true,
      'data.start': { $lte: o.date },
      'data.end': { $gt: o.date },
    },
    { session: tx },
  );
  if (!qualification) conflict('Subject qualification does not cover this lesson date.');
  const available = await db
    .collection<Setting>('scheduleSettings')
    .find(
      {
        schoolId: SCHOOL,
        active: true,
        'data.kind': 'TeacherDayAvailability',
        'data.teacherId': teacherId,
        'data.date': o.date,
        'data.startMinute': { $lt: o.endMinute },
        'data.endMinute': { $gt: o.startMinute },
      },
      { session: tx },
    )
    .toArray();
  if (
    !available.some(
      (s) =>
        s.data.kind === 'TeacherDayAvailability' &&
        s.data.status === 'Available' &&
        s.data.startMinute <= o.startMinute &&
        s.data.endMinute >= o.endMinute,
    ) ||
    available.some((s) => s.data.kind === 'TeacherDayAvailability' && s.data.status !== 'Available')
  )
    conflict(
      'Recorded free availability is required; absent/unavailable intervals block assignment.',
    );
  if (
    (await db.collection<EmployeeAttendance>('employeeAttendance').findOne(
      {
        schoolId: SCHOOL,
        personId: teacherId,
        date: o.date,
        state: 'Verified',
        status: { $in: ['Absent', 'Leave'] },
      },
      { session: tx },
    )) ||
    (await db.collection<LeaveRequest>('leaveRequests').findOne(
      {
        schoolId: SCHOOL,
        personId: teacherId,
        state: 'Approved',
        start: { $lte: o.date },
        end: { $gt: o.date },
      },
      { session: tx },
    ))
  )
    conflict('Teacher is absent or on approved leave.');
  const heads = await db
    .collection<Timetable>('timetableVersions')
    .find({ schoolId: SCHOOL, state: 'Published' }, { session: tx })
    .toArray();
  if (
    await db.collection<Occurrence>('scheduleOccurrences').findOne(
      {
        schoolId: SCHOOL,
        versionId: { $in: heads.map((h) => h._id) },
        teacherId,
        date: o.date,
        startMinute: { $lt: o.endMinute },
        endMinute: { $gt: o.startMinute },
      },
      { session: tx },
    )
  )
    conflict('Teacher has an overlapping published lesson.');
  if (
    await db.collection<ExtraLecture>('extraLectureAssignments').findOne(
      {
        schoolId: SCHOOL,
        teacherId,
        date: o.date,
        state: { $in: ['Assigned', 'Claimed', 'Verified'] },
        startMinute: { $lt: o.endMinute },
        endMinute: { $gt: o.startMinute },
        ...(excluding ? { _id: { $ne: excluding } } : {}),
      },
      { session: tx },
    )
  )
    conflict('Teacher has an overlapping replacement commitment.');
  if (tx) {
    const fenced = await db
      .collection<User>('users')
      .updateOne(
        { _id: ownerId, enabled: true, authorizationVersion: user.authorizationVersion },
        { $inc: { fence: 1 } },
        { session: tx },
      );
    if (!fenced.modifiedCount) conflict('Teacher authority changed.');
  }
  return ownerId;
}
export async function replacementView(
  context: Context,
  query: Record<string, string | undefined> = {},
) {
  const db = await database(),
    a = await actor(context, db),
    office = a.assignments.some((r) => r.grants.some((g) => g.action === 'replacement.manage'));
  await authorize(context, 'replacement.read', {
    _id: SCHOOL,
    schoolId: SCHOOL,
    ownerId: a.user._id,
  });

  const page = Math.max(1, parseInt(query.page ?? '1', 10) || 1);
  const pageSize = Math.min(200, Math.max(10, parseInt(query.pageSize ?? '100', 10) || 100));
  const skip = (page - 1) * pageSize;

  const totalAssignments = await db
    .collection<ExtraLecture>('extraLectureAssignments')
    .countDocuments({ schoolId: SCHOOL, ...(office ? {} : { ownerId: a.user._id }) });

  const assignments = await db
    .collection<ExtraLecture>('extraLectureAssignments')
    .find({ schoolId: SCHOOL, ...(office ? {} : { ownerId: a.user._id }) })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(pageSize)
    .toArray();

  const heads = office
    ? await db
        .collection<Timetable>('timetableVersions')
        .find({ schoolId: SCHOOL, state: 'Published' })
        .toArray()
    : [];
  const headIds = heads.map((h) => h._id);

  // Scope absences to published timetable windows or requested dates
  const dateFilters: Record<string, unknown> = {};
  if (query.from || query.to) {
    if (query.from) dateFilters.$gte = query.from;
    if (query.to) dateFilters.$lte = query.to;
  } else if (heads.length > 0) {
    const minStart = heads
      .map((h) => h.start)
      .filter(Boolean)
      .sort()[0];
    const maxEnd = heads
      .map((h) => h.end)
      .filter(Boolean)
      .sort()
      .reverse()[0];
    if (minStart) dateFilters.$gte = minStart;
    if (maxEnd) dateFilters.$lte = maxEnd;
  }

  const absences =
    office && headIds.length > 0
      ? await db
          .collection<EmployeeAttendance>('employeeAttendance')
          .find({
            schoolId: SCHOOL,
            kind: 'Teacher',
            state: 'Verified',
            status: 'Absent',
            ...(Object.keys(dateFilters).length > 0 ? { date: dateFilters } : {}),
          })
          .sort({ date: -1 })
          .limit(100)
          .toArray()
      : [];

  const affected = [];
  for (const a of absences) {
    if (!headIds.length) break;
    const lessons = await db
      .collection<Occurrence>('scheduleOccurrences')
      .find({
        schoolId: SCHOOL,
        teacherId: a.personId,
        date: a.date,
        versionId: { $in: headIds },
      })
      .limit(100)
      .toArray();

    for (const o of lessons) {
      const teachers = await db
        .collection<{ _id: string; data: { name: string } }>('registryRecords')
        .find({
          schoolId: SCHOOL,
          active: true,
          'data.kind': 'Teacher',
          'data.eligibleSubjectIds': o.subjectId,
        })
        .limit(100)
        .toArray();

      const candidates = [];
      for (const t of teachers) {
        try {
          await source(db, a._id, o._id);
          await eligible(db, t._id, o);
          candidates.push({ id: t._id, name: t.data.name });
        } catch (e) {
          if (!(e instanceof AppError && [403, 409].includes(e.status))) throw e;
        }
      }
      affected.push({
        absenceId: a._id,
        occurrenceId: o._id,
        date: o.date,
        label: `${o.sectionName} · ${o.subjectName} · ${o.periodName}`,
        candidates,
      });
    }
  }

  return {
    office,
    affected,
    totalAssignments,
    page,
    pageSize,
    hasMore: skip + assignments.length < totalAssignments,
    assignments: assignments.map((r) => ({
      id: r._id,
      version: r.version,
      state: r.state,
      date: r.date,
      occurrenceId: r.occurrenceId,
      teacherId: r.teacherId,
      ownerId: r.ownerId,
      assignerId: r.assignerId,
      ...(office || r.ownerId === a.user._id ? { evidence: r.evidence } : {}),
      notificationReadAt: r.notificationReadAt,
    })),
  };
}
export async function assignReplacement(context: Context, raw: unknown, key: string) {
  const v = replacementInput.parse(raw);
  return write(
    context,
    'replacement.manage',
    key,
    { type: 'assignReplacement', v },
    async (db, tx, who) => {
      const { absence, o } = await source(db, v.absenceId, v.occurrenceId, tx);
      // Timetable republication creates new occurrence UUIDs. A real class period
      // may still earn only one replacement/bonus across those versions.
      const commitments = await db
        .collection<ExtraLecture>('extraLectureAssignments')
        .find(
          {
            schoolId: SCHOOL,
            date: o.date,
            state: { $in: ['Assigned', 'Claimed', 'Verified'] },
            startMinute: { $lt: o.endMinute },
            endMinute: { $gt: o.startMinute },
          },
          { session: tx },
        )
        .limit(501)
        .toArray();
      if (commitments.length > 500) conflict('Filter replacement commitments before assigning.');
      const sources = await db
        .collection<Occurrence>('scheduleOccurrences')
        .find(
          { schoolId: SCHOOL, _id: { $in: commitments.map((r) => r.occurrenceId) } },
          { session: tx },
        )
        .toArray();
      if (sources.length !== new Set(commitments.map((r) => r.occurrenceId)).size)
        conflict('A prior replacement source is unavailable for reconciliation.');
      if (sources.some((s) => s.sectionId === o.sectionId))
        conflict(
          'This class period already has a replacement commitment or verified bonus source, including previous timetable versions.',
        );
      const ownerId = await eligible(db, v.teacherId, o, tx);
      const row: ExtraLecture = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        version: 1,
        absenceId: absence._id,
        absenceVersion: absence.version,
        occurrenceId: o._id,
        teacherId: v.teacherId,
        ownerId,
        assignerId: who,
        date: o.date,
        startMinute: o.startMinute,
        endMinute: o.endMinute,
        state: 'Assigned',
        createdAt: new Date(),
      };
      await db.collection<ExtraLecture>('extraLectureAssignments').insertOne(row, { session: tx });
      await db.collection<Notification>('erpNotifications').insertOne(
        {
          _id: randomUUID(),
          schoolId: SCHOOL,
          version: 1,
          recipientId: ownerId,
          sourceEventId: `replacement:${row._id}`,
          kind: 'Replacement',
          resourceId: row._id,
          createdAt: new Date(),
        },
        { session: tx },
      );
      await change(db, tx, who, row._id, v.reason, null, {
        ...row,
        external: 'BlockedConfiguration',
      });
      return { id: row._id, version: 1 };
    },
  );
}
export async function replacementTransition(
  context: Context,
  id: string,
  kind: 'claim' | 'verify' | 'cancel',
  raw: unknown,
  key: string,
) {
  z.uuid().parse(id);
  const v = kind === 'claim' ? claimInput.parse(raw) : transitionInput.parse(raw);
  return write(
    context,
    kind === 'claim'
      ? 'replacement.claim'
      : kind === 'verify'
        ? 'replacement.verify'
        : 'replacement.manage',
    key,
    { type: 'replacementTransition', id, kind, v },
    async (db, tx, who) => {
      const r = await db
        .collection<ExtraLecture>('extraLectureAssignments')
        .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
      if (!r) throw new AppError('NOT_FOUND', 404);
      if (r.version !== v.version || ['Verified', 'Cancelled'].includes(r.state))
        conflict('Replacement version changed or is final.');
      if (kind === 'claim' && (r.state !== 'Assigned' || r.ownerId !== who))
        conflict('Only the assigned teacher can claim delivered teaching.');
      if (
        kind === 'verify' &&
        (r.state !== 'Claimed' || r.ownerId === who || r.assignerId === who || r.claimantId === who)
      )
        throw new AppError('INDEPENDENT_VERIFIER_REQUIRED', 403);
      if (kind !== 'cancel') {
        const { absence, o } = await source(db, r.absenceId, r.occurrenceId, tx);
        if (absence.version !== r.absenceVersion)
          conflict('Absence changed; cancel/review the assignment.');
        await eligible(db, r.teacherId, o, tx, id);
        const nowMinute = Number(
          new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Asia/Karachi',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          })
            .format(new Date())
            .split(':')
            .reduce((s, v, i) => s + Number(v) * (i ? 1 : 60), 0),
        );
        if (r.date > localDate() || (r.date === localDate() && nowMinute < r.endMinute))
          conflict('Teaching cannot be claimed or verified before the lesson ends.');
      }
      if (kind === 'verify')
        await db.collection<ExtraVerification>('extraLectureVerifications').insertOne(
          {
            _id: randomUUID(),
            schoolId: SCHOOL,
            assignmentId: id,
            teacherId: r.teacherId,
            ownerId: r.ownerId,
            date: r.date,
            absenceId: r.absenceId,
            absenceVersion: r.absenceVersion,
            occurrenceId: r.occurrenceId,
            verifierId: who,
            createdAt: new Date(),
          },
          { session: tx },
        );
      const after = {
        ...r,
        version: r.version + 1,
        state:
          kind === 'claim'
            ? ('Claimed' as const)
            : kind === 'verify'
              ? ('Verified' as const)
              : ('Cancelled' as const),
        ...(kind === 'claim' ? { claimantId: who, evidence: claimInput.parse(v).evidence } : {}),
        ...(kind === 'verify' ? { verifierId: who } : {}),
      };
      await db
        .collection<ExtraLecture>('extraLectureAssignments')
        .replaceOne({ _id: id, version: r.version }, after, { session: tx });
      await change(db, tx, who, id, v.reason, r, after);
      return { id, version: after.version };
    },
    async (db, tx) => {
      const r = await db
        .collection<ExtraLecture>('extraLectureAssignments')
        .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
      if (!r) throw new AppError('NOT_FOUND', 404);
      return { _id: id, schoolId: SCHOOL, ownerId: r.ownerId };
    },
  );
}
