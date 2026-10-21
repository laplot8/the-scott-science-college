import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { AppError } from '../http';
import { actor, authorize, idSchema } from '../identity/policy';
import { SCHOOL, type Context, type User, type RoleAssignment } from '../identity/types';
import { reference, change, write, database, type Store, type Tx } from '../registry/store';
import { yearFor } from '../registry/service';
import {
  dateSchema,
  reasonSchema,
  contains,
  overlaps,
  type RegistryRecord,
  type Allocation,
  type Enrollment,
} from '../registry/schema';
import {
  settingSchema,
  settingKinds,
  draftSchema,
  editDraftSchema,
  decisionSchema,
  weekQuery,
  addDays,
  type SettingInput,
  type Setting,
  type LessonSlot,
  type Timetable,
  type TeachingAssignment,
  type Occurrence,
} from './schema';
function conflict(message: string): never {
  throw new AppError('SCHEDULE_CONFLICT', 409, message);
}
async function setting(db: Store, id: string, kind: SettingInput['kind'], tx?: Tx) {
  const r = await db
    .collection<Setting>('scheduleSettings')
    .findOne({ _id: id, schoolId: SCHOOL, 'data.kind': kind, active: true }, { session: tx });
  if (!r) conflict(`An active ${kind} reference is required.`);
  return r;
}
async function activeYear(db: Store, id: string, tx?: Tx) {
  const y = await reference(db, id, 'AcademicYear', tx);
  if (y.data.kind !== 'AcademicYear' || y.data.state !== 'Active')
    conflict('Scheduling requires an Active academic year.');
  return y;
}
async function published(db: Store, tx?: Tx) {
  const rows = await db
    .collection<Timetable>('timetableVersions')
    .find({ schoolId: SCHOOL, state: 'Published' }, { session: tx })
    .limit(1001)
    .toArray();
  if (rows.length > 1000)
    conflict('Current publication scope exceeds the local collision-check limit.');
  return rows;
}
async function validateSetting(db: Store, data: SettingInput, tx: Tx, old?: Setting) {
  if (old && (old.data.kind !== data.kind || old.data.code !== data.code))
    conflict('Setting type and code are immutable.');
  if ('startMinute' in data && data.startMinute >= data.endMinute)
    conflict('End time must follow start time within the same local day.');
  if ('start' in data && data.start >= data.end)
    conflict('Eligibility end date must follow its start.');
  if ('yearId' in data) {
    const y = await activeYear(db, data.yearId, tx);
    if (y.data.kind !== 'AcademicYear') throw Error('INVALID_YEAR');
    if ('date' in data && !contains(y.data.start, y.data.end, data.date))
      conflict('Calendar date is outside the academic year.');
  }
  if (
    data.kind === 'Period' &&
    (await db.collection<Setting>('scheduleSettings').findOne(
      {
        schoolId: SCHOOL,
        active: true,
        'data.kind': 'Period',
        'data.yearId': data.yearId,
        'data.startMinute': { $lt: data.endMinute },
        'data.endMinute': { $gt: data.startMinute },
        _id: { $ne: old?._id ?? '' },
      },
      { session: tx },
    ))
  )
    conflict('Periods overlap in this academic year.');
  if (data.kind === 'TeacherEligibility') {
    const t = await reference(db, data.teacherId, 'Teacher', tx);
    await reference(db, data.subjectId, 'Subject', tx);
    if (
      t.data.kind !== 'Teacher' ||
      !t.data.eligibilityVerified ||
      !t.data.eligibleSubjectIds.includes(data.subjectId)
    )
      conflict('Teacher registry must contain an explicitly verified subject assertion.');
    if (
      await db.collection<Setting>('scheduleSettings').findOne(
        {
          schoolId: SCHOOL,
          active: true,
          'data.kind': 'TeacherEligibility',
          'data.teacherId': data.teacherId,
          'data.subjectId': data.subjectId,
          'data.start': { $lt: data.end },
          'data.end': { $gt: data.start },
          _id: { $ne: old?._id ?? '' },
        },
        { session: tx },
      )
    )
      conflict('Dated eligibility intervals overlap.');
  }
  if (data.kind === 'TeacherDayAvailability') await reference(db, data.teacherId, 'Teacher', tx);
  if (old && ['Period', 'Room', 'SchoolDayCalendar'].includes(old.data.kind)) {
    const versions = await published(db, tx),
      ids = versions.map((v) => v._id);
    const filter =
      old.data.kind === 'Period'
        ? { periodId: old._id }
        : old.data.kind === 'Room'
          ? { roomId: old._id }
          : old.data.kind === 'SchoolDayCalendar'
            ? { yearId: old.data.yearId, date: old.data.date }
            : conflict('Unsupported protected setting.');
    if (
      await db
        .collection<Occurrence>('scheduleOccurrences')
        .findOne({ schoolId: SCHOOL, versionId: { $in: ids }, ...filter }, { session: tx })
    )
      conflict(
        'A current published schedule uses this setting. Publish a corrected timetable before changing it.',
      );
  }
}
export async function saveSetting(context: Context, raw: unknown, key: string, id?: string) {
  const input = z
    .object({
      data: settingSchema,
      reason: reasonSchema,
      expectedVersion: z.number().int().positive().optional(),
      active: z.boolean().default(true),
    })
    .strict()
    .parse(raw);
  if (id) idSchema.parse(id);
  return write(
    context,
    'schedule.manage',
    key,
    { operation: 'schedule.setting', id, ...input },
    async (db, tx, by) => {
      const old = id
        ? await db
            .collection<Setting>('scheduleSettings')
            .findOne({ _id: id, schoolId: SCHOOL }, { session: tx })
        : null;
      if (id && !old) throw new AppError('NOT_FOUND', 404);
      if (old && old.version !== input.expectedVersion) conflict('Stale setting version. Reload.');
      await validateSetting(db, input.data, tx, old ?? undefined);
      const row: Setting = {
        _id: old?._id ?? randomUUID(),
        schoolId: SCHOOL,
        data: input.data,
        active: input.active,
        version: (old?.version ?? 0) + 1,
        createdAt: old?.createdAt ?? new Date(),
        updatedAt: new Date(),
      };
      if (old)
        await db
          .collection<Setting>('scheduleSettings')
          .replaceOne({ _id: row._id, version: old.version }, row, { session: tx });
      else await db.collection<Setting>('scheduleSettings').insertOne(row, { session: tx });
      await change(db, tx, by, row._id, input.reason, old, row);
      return { id: row._id, version: row.version };
    },
  );
}
export async function settings(context: Context, raw: unknown = {}) {
  const q = z
    .object({
      after: idSchema.optional(),
      kind: z.enum(settingKinds).optional(),
      search: z.string().trim().max(80).default(''),
    })
    .strict()
    .parse(raw);
  await authorize(context, 'schedule.manage', { _id: SCHOOL, schoolId: SCHOOL });
  const db = await database(),
    literal = q.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const filter = {
    schoolId: SCHOOL,
    ...(q.kind ? { 'data.kind': q.kind } : {}),
    ...(literal
      ? {
          $or: [
            { 'data.code': { $regex: literal, $options: 'i' } },
            { 'data.name': { $regex: literal, $options: 'i' } },
          ],
        }
      : {}),
  };
  const rows = await db
    .collection<Setting>('scheduleSettings')
    .find({ ...filter, ...(q.after ? { _id: { $gt: q.after } } : {}) })
    .sort({ _id: 1 })
    .limit(101)
    .toArray();
  const total = await db.collection<Setting>('scheduleSettings').countDocuments(filter),
    page = rows.slice(0, 100);
  await authorize(context, 'schedule.manage', { _id: SCHOOL, schoolId: SCHOOL });
  return { rows: page, total, nextCursor: rows.length > 100 ? page.at(-1)!._id : null };
}
export async function choices(context: Context, raw: unknown = {}) {
  const q = z
    .object({
      part: z.enum(['records', 'allocations']).default('records'),
      after: idSchema.optional(),
      kind: z
        .enum(['AcademicYear', 'GradeSection', 'Subject', 'Teacher', 'ClassSubjectOffering'])
        .optional(),
      search: z.string().trim().max(80).default(''),
    })
    .strict()
    .parse(raw);
  await authorize(context, 'schedule.manage', { _id: SCHOOL, schoolId: SCHOOL });
  const db = await database(),
    literal = q.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const recordFilter = {
    schoolId: SCHOOL,
    active: true,
    'data.kind': q.kind ?? {
      $in: ['AcademicYear', 'GradeSection', 'Subject', 'Teacher', 'ClassSubjectOffering'],
    },
    ...(literal
      ? {
          $or: [
            { 'data.code': { $regex: literal, $options: 'i' } },
            { 'data.name': { $regex: literal, $options: 'i' } },
          ],
        }
      : {}),
  };
  type Relation = {
    _id: string;
    data: {
      kind: string;
      code: string;
      name: string;
      state?: string;
      start?: string;
      end?: string;
    };
  };
  let records: Relation[] = [],
    allocations: TeachingAssignment[] = [],
    nextCursor: string | null = null,
    total = 0;
  if (q.part === 'records') {
    const page = await db
      .collection<RegistryRecord>('registryRecords')
      .find({ ...recordFilter, ...(q.after ? { _id: { $gt: q.after } } : {}) })
      .project<Relation>({
        _id: 1,
        'data.kind': 1,
        'data.code': 1,
        'data.name': 1,
        'data.state': 1,
        'data.start': 1,
        'data.end': 1,
      })
      .sort({ _id: 1 })
      .limit(101)
      .toArray();
    records = page.slice(0, 100);
    nextCursor = page.length > 100 ? records.at(-1)!._id : null;
    total = await db.collection<RegistryRecord>('registryRecords').countDocuments(recordFilter);
  } else {
    const filter = { schoolId: SCHOOL, revoked: false, teacherId: { $exists: true } };
    const page = await db
      .collection<TeachingAssignment>('scopeAssignments')
      .find({ ...filter, ...(q.after ? { _id: { $gt: q.after } } : {}) })
      .sort({ _id: 1 })
      .limit(101)
      .toArray();
    allocations = page.slice(0, 100);
    nextCursor = page.length > 100 ? allocations.at(-1)!._id : null;
    total = await db.collection<TeachingAssignment>('scopeAssignments').countDocuments(filter);
    records = await db
      .collection<RegistryRecord>('registryRecords')
      .find({
        schoolId: SCHOOL,
        _id: { $in: allocations.flatMap((a) => [a.teacherId, a.sectionId, a.subjectId]) },
      })
      .project<Relation>({ _id: 1, 'data.name': 1 })
      .toArray();
  }
  await authorize(context, 'schedule.manage', { _id: SCHOOL, schoolId: SCHOOL });
  const label = (id: string) =>
    records.find((r) => r._id === id)?.data.name ?? 'Historical reference';
  return {
    nextCursor,
    total,
    part: q.part,
    records: (q.part === 'records' ? records : []).map((r) => ({
      id: r._id,
      kind: r.data.kind,
      code: r.data.code,
      name: r.data.name,
      ...(r.data.kind === 'AcademicYear'
        ? { state: r.data.state, start: r.data.start, end: r.data.end }
        : {}),
    })),
    allocations: allocations.map((a) => ({
      id: a._id,
      version: a.version,
      teacherId: a.teacherId,
      sectionId: a.sectionId,
      subjectId: a.subjectId,
      offeringId: a.offeringId,
      start: a.validFrom,
      end: a.validUntil,
      eligibilityId: a.eligibilityId,
      teacherName: label(a.teacherId),
      sectionName: label(a.sectionId),
      subjectName: label(a.subjectId),
    })),
  };
}
export async function bindAssignment(context: Context, raw: unknown, key: string) {
  const input = z
    .object({
      allocationId: z.uuid(),
      eligibilityId: z.uuid(),
      expectedVersion: z.number().int().positive(),
      reason: reasonSchema,
    })
    .strict()
    .parse(raw);
  return write(
    context,
    'schedule.manage',
    key,
    { operation: 'assignment.verify', ...input },
    async (db, tx, by) => {
      const a = await db.collection<Allocation>('scopeAssignments').findOne(
        {
          _id: input.allocationId,
          schoolId: SCHOOL,
          teacherId: { $exists: true },
          revoked: false,
        },
        { session: tx },
      );
      if (!a) conflict('An active teaching allocation is required.');
      if (a.version !== input.expectedVersion) conflict('Allocation changed. Reload.');
      const e = await setting(db, input.eligibilityId, 'TeacherEligibility', tx);
      if (
        e.data.kind !== 'TeacherEligibility' ||
        !e.data.verified ||
        e.data.teacherId !== a.teacherId ||
        e.data.subjectId !== a.subjectId ||
        e.data.start > a.validFrom ||
        e.data.end < a.validUntil
      )
        conflict(
          'Verified eligibility must cover the exact allocated teacher, subject and full date interval.',
        );
      await yearFor(db, a.sectionId, tx);
      const next: TeachingAssignment = { ...a, eligibilityId: e._id, version: a.version + 1 };
      await db
        .collection<TeachingAssignment>('scopeAssignments')
        .replaceOne({ _id: a._id, version: a.version }, next, { session: tx });
      await db
        .collection<User>('users')
        .updateOne({ _id: a.userId, schoolId: SCHOOL }, { $inc: { fence: 1 } }, { session: tx });
      await change(db, tx, by, a._id, input.reason, a, next);
      return { id: a._id, version: next.version };
    },
  );
}
async function expand(db: Store, t: Timetable, tx: Tx) {
  const year = await activeYear(db, t.yearId, tx);
  if (year.data.kind !== 'AcademicYear' || t.start < year.data.start || t.end > year.data.end)
    conflict('Timetable must fit its active academic year.');
  if (!t.slots.length) conflict('A timetable requires at least one lesson before publishing.');
  // All reads stay in the same fenced transaction. Fetch relationships once per
  // publication instead of repeating user/role/registry/calendar queries per slot.
  const assignments = await db
      .collection<TeachingAssignment>('scopeAssignments')
      .find(
        {
          schoolId: SCHOOL,
          _id: { $in: [...new Set(t.slots.map((s) => s.assignmentId))] },
          revoked: false,
        },
        { session: tx },
      )
      .toArray(),
    userIds = [...new Set(assignments.map((a) => a.userId))],
    teacherIds = [...new Set(assignments.map((a) => a.teacherId))],
    dates = [...new Set(t.slots.map((s) => s.date))],
    references = await db
      .collection<RegistryRecord>('registryRecords')
      .find(
        {
          schoolId: SCHOOL,
          active: true,
          _id: {
            $in: [
              ...new Set(
                assignments.flatMap((a) => [a.offeringId, a.teacherId, a.sectionId, a.subjectId]),
              ),
            ],
          },
        },
        { session: tx },
      )
      .toArray(),
    settingRows = await db
      .collection<Setting>('scheduleSettings')
      .find(
        {
          schoolId: SCHOOL,
          active: true,
          $or: [
            {
              _id: {
                $in: [
                  ...new Set([
                    ...t.slots.flatMap((s) => (s.roomId ? [s.periodId, s.roomId] : [s.periodId])),
                    ...assignments.flatMap((a) => (a.eligibilityId ? [a.eligibilityId] : [])),
                  ]),
                ],
              },
            },
            {
              'data.kind': 'SchoolDayCalendar',
              'data.yearId': t.yearId,
              'data.date': { $in: dates },
            },
            {
              'data.kind': 'TeacherDayAvailability',
              'data.teacherId': { $in: teacherIds },
              'data.date': { $in: dates },
              'data.status': { $in: ['Absent', 'Unavailable'] },
            },
          ],
        },
        { session: tx },
      )
      .limit(5001)
      .toArray(),
    users = await db
      .collection<User>('users')
      .find({ schoolId: SCHOOL, _id: { $in: userIds }, enabled: true }, { session: tx })
      .toArray(),
    roles = await db
      .collection<RoleAssignment>('roleAssignments')
      .find(
        {
          schoolId: SCHOOL,
          userId: { $in: userIds },
          roleId: 'Teacher',
          enabled: true,
          validFrom: { $lte: new Date() },
          validUntil: { $gt: new Date() },
        },
        { session: tx },
      )
      .toArray(),
    fenced = new Set<string>();
  if (settingRows.length > 5000)
    conflict('Narrow publication scope; related settings exceed the local safety bound.');
  function ref(id: string, kind: RegistryRecord['data']['kind']) {
    const r = references.find((r) => r._id === id && r.data.kind === kind);
    if (!r) conflict(`An active ${kind} reference is required.`);
    return r;
  }
  function localSetting(id: string, kind: SettingInput['kind']) {
    const r = settingRows.find((r) => r._id === id && r.data.kind === kind);
    if (!r) conflict(`An active ${kind} reference is required.`);
    return r;
  }
  const rows: Occurrence[] = [];
  for (const slot of t.slots) {
    if (!contains(t.start, t.end, slot.date))
      conflict('Lesson date is outside the timetable window.');
    const day = settingRows.find(
      (r) =>
        r.data.kind === 'SchoolDayCalendar' &&
        r.data.yearId === t.yearId &&
        r.data.date === slot.date,
    );
    if (day?.data.kind !== 'SchoolDayCalendar' || day.data.status !== 'TeachingDay')
      conflict(
        'Every lesson requires an explicit TeachingDay; holidays and unrecorded days cannot be published.',
      );
    const p = localSetting(slot.periodId, 'Period');
    if (p.data.kind !== 'Period' || p.data.yearId !== t.yearId)
      conflict('Period belongs to another academic year.');
    const { startMinute, endMinute } = p.data;
    const a = assignments.find((a) => a._id === slot.assignmentId);
    if (!a?.eligibilityId || !contains(a.validFrom, a.validUntil, slot.date))
      conflict('Lesson needs an effective, verified TeachingAssignment.');
    const offering = ref(a.offeringId, 'ClassSubjectOffering'),
      teacher = ref(a.teacherId, 'Teacher'),
      section = ref(a.sectionId, 'GradeSection'),
      subject = ref(a.subjectId, 'Subject');
    if (
      offering.data.kind !== 'ClassSubjectOffering' ||
      offering.data.sectionId !== a.sectionId ||
      offering.data.subjectId !== a.subjectId ||
      !contains(offering.data.start, offering.data.end, slot.date) ||
      section.data.kind !== 'GradeSection' ||
      section.data.yearId !== t.yearId
    )
      conflict('Offering, section, subject or date no longer matches the assignment.');
    if (
      teacher.data.kind !== 'Teacher' ||
      !teacher.data.eligibilityVerified ||
      !teacher.data.eligibleSubjectIds.includes(a.subjectId) ||
      teacher.data.userId !== a.userId
    )
      conflict('Verified teacher eligibility is missing.');
    const enabled = users.find((u) => u._id === a.userId),
      role = roles.find((r) => r.userId === a.userId);
    if (!enabled || !role) conflict('Teacher account or role is inactive.');
    if (!fenced.has(a.userId)) {
      const teacherFence = await db.collection<User>('users').updateOne(
        {
          _id: a.userId,
          schoolId: SCHOOL,
          enabled: true,
          authorizationVersion: enabled.authorizationVersion,
        },
        { $inc: { fence: 1 } },
        { session: tx },
      );
      if (teacherFence.modifiedCount !== 1)
        conflict('Teacher authorization changed during publication.');
      fenced.add(a.userId);
    }
    const eligibility = localSetting(a.eligibilityId, 'TeacherEligibility');
    if (
      eligibility.data.kind !== 'TeacherEligibility' ||
      !eligibility.data.verified ||
      eligibility.data.teacherId !== a.teacherId ||
      eligibility.data.subjectId !== a.subjectId ||
      !contains(eligibility.data.start, eligibility.data.end, slot.date)
    )
      conflict('Dated subject eligibility does not cover this lesson.');
    const unavailable = settingRows.find(
      (r) =>
        r.data.kind === 'TeacherDayAvailability' &&
        r.data.teacherId === a.teacherId &&
        r.data.date === slot.date &&
        ['Absent', 'Unavailable'].includes(r.data.status) &&
        r.data.startMinute < endMinute &&
        r.data.endMinute > startMinute,
    );
    if (unavailable) conflict('Teacher has an overlapping absence or unavailability declaration.');
    const room = slot.roomId ? localSetting(slot.roomId, 'Room') : undefined;
    rows.push({
      _id: randomUUID(),
      schoolId: SCHOOL,
      versionId: t._id,
      slotId: slot.slotId,
      yearId: t.yearId,
      assignmentId: a._id,
      teacherId: a.teacherId,
      teacherUserId: a.userId,
      sectionId: a.sectionId,
      subjectId: a.subjectId,
      periodId: p._id,
      ...(room ? { roomId: room._id, roomName: room.data.name } : {}),
      date: slot.date,
      startMinute: p.data.startMinute,
      endMinute: p.data.endMinute,
      timezone: 'Asia/Karachi',
      teacherName: teacher.data.name,
      sectionName: section.data.name,
      subjectName: subject.data.name,
      periodName: p.data.name,
      eligibilityId: eligibility._id,
      eligibilityVersion: eligibility.version,
    });
  }
  return rows;
}
export function assertNoCollisions(rows: Occurrence[]) {
  for (let i = 0; i < rows.length; i++)
    for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i],
        b = rows[j];
      if (
        a.date === b.date &&
        a.startMinute < b.endMinute &&
        b.startMinute < a.endMinute &&
        (a.teacherId === b.teacherId ||
          a.sectionId === b.sectionId ||
          (a.roomId && a.roomId === b.roomId))
      )
        conflict('Teacher, section or room has simultaneous lessons.');
    }
}
function draftWindow(start: string, end: string, slots: LessonSlot[]) {
  if (start >= end || end > addDays(start, 366))
    conflict('Use a nonempty timetable window of at most366 days.');
  if (new Set(slots.map((s) => s.slotId)).size !== slots.length)
    conflict('Duplicate draft slot identifiers.');
  if (slots.some((s) => !contains(start, end, s.date)))
    conflict('Slot date is outside the draft window.');
}
export async function createDraft(context: Context, raw: unknown, key: string) {
  const input = draftSchema.parse(raw);
  draftWindow(input.start, input.end, input.slots);
  return write(
    context,
    'schedule.manage',
    key,
    { operation: 'draft.create', ...input },
    async (db, tx, by) => {
      await activeYear(db, input.yearId, tx);
      const row: Timetable = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        yearId: input.yearId,
        name: input.name,
        start: input.start,
        end: input.end,
        ...(input.basedOn ? { basedOn: input.basedOn } : {}),
        slots: input.slots,
        state: 'Draft',
        version: 1,
        createdAt: new Date(),
      };
      await db.collection<Timetable>('timetableVersions').insertOne(row, { session: tx });
      await change(db, tx, by, row._id, input.reason, null, row);
      return { id: row._id, version: 1 };
    },
  );
}
export async function editDraft(context: Context, id: string, raw: unknown, key: string) {
  idSchema.parse(id);
  const input = editDraftSchema.parse(raw);
  return write(
    context,
    'schedule.manage',
    key,
    { operation: 'draft.edit', id, ...input },
    async (db, tx, by) => {
      const old = await db
        .collection<Timetable>('timetableVersions')
        .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
      if (!old) throw new AppError('NOT_FOUND', 404);
      if (old.state !== 'Draft' || old.version !== input.expectedVersion)
        conflict('Only the current Draft version can be edited.');
      await activeYear(db, old.yearId, tx);
      draftWindow(old.start, old.end, input.slots);
      const next = { ...old, name: input.name, slots: input.slots, version: old.version + 1 };
      await db
        .collection<Timetable>('timetableVersions')
        .replaceOne({ _id: id, version: old.version }, next, { session: tx });
      await change(db, tx, by, id, input.reason, old, next);
      return { id, version: next.version };
    },
  );
}
async function publishTx(db: Store, tx: Tx, by: string, t: Timetable, reason: string) {
  const current = await published(db, tx),
    overlapping = current.filter(
      (v) => v.yearId === t.yearId && overlaps(v.start, v.end, t.start, t.end),
    );
  if (
    overlapping.length &&
    (overlapping.length !== 1 ||
      overlapping[0]._id !== t.basedOn ||
      overlapping[0].start !== t.start ||
      overlapping[0].end !== t.end)
  )
    conflict(
      'A current publication overlaps. Clone its exact window and basedOn version to replace it.',
    );
  if (!overlapping.length && t.basedOn)
    conflict('The publication being replaced is no longer current.');
  const rows = await expand(db, t, tx),
    other = await db
      .collection<Occurrence>('scheduleOccurrences')
      .find(
        {
          schoolId: SCHOOL,
          versionId: {
            $in: current.filter((v) => !overlapping.some((o) => o._id === v._id)).map((v) => v._id),
          },
          date: { $gte: t.start, $lt: t.end },
        },
        { session: tx },
      )
      .limit(1001)
      .toArray();
  if (other.length > 1000) conflict('Publication collision window exceeds the local limit.');
  assertNoCollisions([...rows, ...other]);
  for (const old of overlapping) {
    const retired = { ...old, state: 'Superseded' as const, version: old.version + 1 };
    await db
      .collection<Timetable>('timetableVersions')
      .replaceOne({ _id: old._id, version: old.version }, retired, { session: tx });
    await change(db, tx, by, old._id, reason, old, retired);
  }
  await db.collection<Occurrence>('scheduleOccurrences').insertMany(rows, { session: tx });
  const next = {
    ...t,
    state: 'Published' as const,
    publishedAt: new Date(),
    version: t.version + 1,
  };
  await db
    .collection<Timetable>('timetableVersions')
    .replaceOne({ _id: t._id, version: t.version }, next, { session: tx });
  await change(db, tx, by, t._id, reason, t, next);
  return { id: t._id, version: next.version };
}
export async function publishDraft(context: Context, id: string, raw: unknown, key: string) {
  idSchema.parse(id);
  const input = decisionSchema.parse(raw);
  return write(
    context,
    'schedule.publish',
    key,
    { operation: 'draft.publish', id, ...input },
    async (db, tx, by) => {
      const t = await db
        .collection<Timetable>('timetableVersions')
        .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
      if (!t) throw new AppError('NOT_FOUND', 404);
      if (t.state !== 'Draft' || t.version !== input.expectedVersion)
        conflict('Only the current Draft version can be published.');
      return publishTx(db, tx, by, t, input.reason);
    },
  );
}
export async function restoreVersion(context: Context, id: string, raw: unknown, key: string) {
  idSchema.parse(id);
  const input = z
    .object({
      currentId: z.uuid(),
      expectedVersion: z.number().int().positive(),
      reason: reasonSchema,
    })
    .strict()
    .parse(raw);
  return write(
    context,
    'schedule.publish',
    key,
    { operation: 'version.restore', id, ...input },
    async (db, tx, by) => {
      const old = await db
          .collection<Timetable>('timetableVersions')
          .findOne({ _id: id, schoolId: SCHOOL, state: 'Superseded' }, { session: tx }),
        head = await db.collection<Timetable>('timetableVersions').findOne(
          {
            _id: input.currentId,
            schoolId: SCHOOL,
            state: 'Published',
            version: input.expectedVersion,
          },
          { session: tx },
        );
      if (
        !old ||
        !head ||
        old.start !== head.start ||
        old.end !== head.end ||
        old.yearId !== head.yearId
      )
        conflict(
          'Restore requires a historical version and the exact current publication window/version.',
        );
      const next: Timetable = {
        ...old,
        _id: randomUUID(),
        name: `Synthetic restored ${old._id.slice(0, 8)}`,
        state: 'Draft',
        basedOn: head._id,
        restoredFrom: old._id,
        version: 1,
        createdAt: new Date(),
      };
      delete next.publishedAt;
      await db.collection<Timetable>('timetableVersions').insertOne(next, { session: tx });
      await change(db, tx, by, next._id, input.reason, null, next);
      return publishTx(db, tx, by, next, input.reason);
    },
  );
}
export async function versions(context: Context) {
  await authorize(context, 'schedule.manage', { _id: SCHOOL, schoolId: SCHOOL });
  return (await database())
    .collection<Timetable>('timetableVersions')
    .find({ schoolId: SCHOOL })
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();
}
async function reader(context: Context) {
  const a = await actor(context);
  const full = a.assignments.some((r) =>
    r.grants.some((g) => g.action === 'schedule.read' && ['school', 'office'].includes(g.scope)),
  );
  await authorize(context, 'schedule.read', {
    _id: a.user._id,
    schoolId: SCHOOL,
    ownerId: a.user._id,
  });
  return { a, full };
}
export async function schedule(context: Context, raw: unknown) {
  const q = weekQuery.parse(raw),
    end = addDays(q.start, 7),
    { a, full } = await reader(context),
    db = await database();
  const profiles = await db
      .collection<RegistryRecord>('registryRecords')
      .find({ schoolId: SCHOOL, active: true, 'data.userId': a.user._id })
      .toArray(),
    studentIds = profiles
      .filter((p) => p.data.kind === 'Student' && a.assignments.some((r) => r.roleId === 'Student'))
      .map((p) => p._id),
    teacherIds = profiles
      .filter((p) => p.data.kind === 'Teacher' && a.assignments.some((r) => r.roleId === 'Teacher'))
      .map((p) => p._id);
  const liveAllocations = await db
    .collection<Allocation>('scopeAssignments')
    .find({
      schoolId: SCHOOL,
      userId: a.user._id,
      revoked: false,
      validFrom: { $lt: end },
      validUntil: { $gt: q.start },
    })
    .toArray();
  const enrollments = await db
    .collection<Enrollment>('enrollments')
    .find({
      schoolId: SCHOOL,
      studentId: { $in: studentIds },
      start: { $lt: end },
      end: { $gt: q.start },
    })
    .toArray();
  if (!full && q.teacherId && !teacherIds.includes(q.teacherId) && !studentIds.length)
    throw new AppError('FORBIDDEN', 403);
  if (!full && q.sectionId && !enrollments.some((e) => e.sectionId === q.sectionId)) {
    const allocated = await db.collection<Allocation>('scopeAssignments').findOne({
      schoolId: SCHOOL,
      userId: a.user._id,
      sectionId: q.sectionId,
      revoked: false,
      validFrom: { $lt: end },
      validUntil: { $gt: q.start },
    });
    if (!allocated) throw new AppError('FORBIDDEN', 403);
  }
  const vs = q.versionId
    ? await db
        .collection<Timetable>('timetableVersions')
        .find({ _id: q.versionId, schoolId: SCHOOL, state: { $in: ['Published', 'Superseded'] } })
        .toArray()
    : await published(db);
  const all = await db
    .collection<Occurrence>('scheduleOccurrences')
    .find({
      schoolId: SCHOOL,
      versionId: { $in: vs.map((v) => v._id) },
      date: { $gte: q.start, $lt: end },
      ...(q.sectionId ? { sectionId: q.sectionId } : {}),
      ...(q.teacherId ? { teacherId: q.teacherId } : {}),
      ...(full
        ? {}
        : {
            $or: [
              {
                teacherId: { $in: teacherIds },
                assignmentId: { $in: liveAllocations.map((a) => a._id) },
              },
              ...enrollments.map((e) => ({
                sectionId: e.sectionId,
                date: {
                  $gte: e.start > q.start ? e.start : q.start,
                  $lt: e.end < end ? e.end : end,
                },
              })),
            ],
          }),
    })
    .sort({ date: 1, startMinute: 1, sectionName: 1 })
    .limit(501)
    .toArray();
  if (all.length > 500)
    conflict('Schedule exceeds the local weekly limit. Narrow the section/teacher.');
  const rows = full
    ? all
    : all.filter(
        (o) =>
          (teacherIds.includes(o.teacherId) &&
            liveAllocations.some(
              (x) => x._id === o.assignmentId && contains(x.validFrom, x.validUntil, o.date),
            )) ||
          enrollments.some((e) => e.sectionId === o.sectionId && contains(e.start, e.end, o.date)),
      );
  return {
    start: q.start,
    end,
    timezone: 'Asia/Karachi',
    rows: rows.map(({ teacherUserId, schoolId, eligibilityId, eligibilityVersion, ...o }) => {
      void teacherUserId;
      void schoolId;
      void eligibilityId;
      void eligibilityVersion;
      return o;
    }),
  };
}
export async function availableReplacementTeachers(
  context: Context,
  sectionId: string,
  periodId: string,
  date: string,
  subjectId: string,
) {
  [sectionId, periodId, subjectId].forEach((v) => idSchema.parse(v));
  dateSchema.parse(date);
  await authorize(context, 'schedule.availability', { _id: sectionId, schoolId: SCHOOL });
  const db = await database();
  const y = await yearFor(db, sectionId);
  const p = await setting(db, periodId, 'Period');
  if (p.data.kind !== 'Period' || p.data.yearId !== y.year._id) conflict('Period/year mismatch.');
  const period = p.data;
  const day = await db.collection<Setting>('scheduleSettings').findOne({
    schoolId: SCHOOL,
    active: true,
    'data.kind': 'SchoolDayCalendar',
    'data.yearId': y.year._id,
    'data.date': date,
  });
  if (day?.data.kind !== 'SchoolDayCalendar' || day.data.status !== 'TeachingDay')
    conflict('Replacement lookup requires an explicit teaching day.');
  const offering = await db.collection<RegistryRecord>('registryRecords').findOne({
    schoolId: SCHOOL,
    active: true,
    'data.kind': 'ClassSubjectOffering',
    'data.sectionId': sectionId,
    'data.subjectId': subjectId,
    'data.start': { $lte: date },
    'data.end': { $gt: date },
  });
  if (!offering) conflict('Subject offering is unavailable on that date.');
  const teachers = await db
    .collection<RegistryRecord>('registryRecords')
    .find({
      schoolId: SCHOOL,
      active: true,
      'data.kind': 'Teacher',
      'data.eligibleSubjectIds': subjectId,
    })
    .limit(101)
    .toArray();
  if (teachers.length > 100)
    conflict('Narrow the replacement candidate pool before live use (local limit100).');
  const vs = await published(db),
    busy = await db
      .collection<Occurrence>('scheduleOccurrences')
      .find({
        schoolId: SCHOOL,
        versionId: { $in: vs.map((v) => v._id) },
        date,
        startMinute: { $lt: p.data.endMinute },
        endMinute: { $gt: p.data.startMinute },
      })
      .toArray();
  const result = [];
  for (const t of teachers) {
    if (t.data.kind !== 'Teacher') continue;
    const reasons: string[] = [];
    const user = await db
        .collection<User>('users')
        .findOne({ _id: t.data.userId, schoolId: SCHOOL, enabled: true }),
      role = await db.collection<RoleAssignment>('roleAssignments').findOne({
        userId: t.data.userId,
        schoolId: SCHOOL,
        roleId: 'Teacher',
        enabled: true,
        validFrom: { $lte: new Date() },
        validUntil: { $gt: new Date() },
      });
    if (!user || !role) reasons.push('InactiveAccount');
    const attendance = await db
      .collection<{
        schoolId: string;
        personId: string;
        date: string;
        state: string;
        status: string;
      }>('employeeAttendance')
      .findOne({ schoolId: SCHOOL, personId: t._id, date, state: 'Verified' });
    if (attendance?.status === 'Absent') reasons.push('Absent');
    if (
      attendance?.status === 'Leave' ||
      (await db
        .collection<{
          schoolId: string;
          personId: string;
          state: string;
          start: string;
          end: string;
        }>('leaveRequests')
        .findOne({
          schoolId: SCHOOL,
          personId: t._id,
          state: 'Approved',
          start: { $lte: date },
          end: { $gt: date },
        }))
    )
      reasons.push('ApprovedLeave');
    const eligible = await db.collection<Setting>('scheduleSettings').findOne({
      schoolId: SCHOOL,
      active: true,
      'data.kind': 'TeacherEligibility',
      'data.teacherId': t._id,
      'data.subjectId': subjectId,
      'data.verified': true,
      'data.start': { $lte: date },
      'data.end': { $gt: date },
    });
    if (!t.data.eligibilityVerified || !t.data.eligibleSubjectIds.includes(subjectId) || !eligible)
      reasons.push('UnqualifiedForDate');
    const availability = await db
      .collection<Setting>('scheduleSettings')
      .find({
        schoolId: SCHOOL,
        active: true,
        'data.kind': 'TeacherDayAvailability',
        'data.teacherId': t._id,
        'data.date': date,
        'data.startMinute': { $lt: p.data.endMinute },
        'data.endMinute': { $gt: p.data.startMinute },
      })
      .toArray();
    if (
      availability.some(
        (s) => s.data.kind === 'TeacherDayAvailability' && s.data.status === 'Absent',
      )
    )
      reasons.push('Absent');
    if (
      availability.some(
        (s) => s.data.kind === 'TeacherDayAvailability' && s.data.status === 'Unavailable',
      )
    )
      reasons.push('Unavailable');
    if (
      !availability.some(
        (s) =>
          s.data.kind === 'TeacherDayAvailability' &&
          s.data.status === 'Available' &&
          s.data.startMinute <= period.startMinute &&
          s.data.endMinute >= period.endMinute,
      )
    )
      reasons.push('AvailabilityNotRecorded');
    if (busy.some((o) => o.teacherId === t._id)) reasons.push('Busy');
    result.push({ teacherId: t._id, name: t.data.name, available: reasons.length === 0, reasons });
  }
  return { sectionId, periodId, date, subjectId, candidates: result, readOnly: true };
}
