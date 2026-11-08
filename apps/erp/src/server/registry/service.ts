import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { AppError } from '../http';
import { actor, authorize, idSchema, localDate } from '../identity/policy';
import { encrypt, decrypt } from '../identity/crypto';
import { SCHOOL, type Context, type User, type RoleAssignment } from '../identity/types';
import { reference, change, write, database, type Store, type Tx } from './store';
import {
  createSchema,
  updateSchema,
  enrollmentSchema,
  transitionSchema,
  guardianSchema,
  guardianUpdateSchema,
  allocationSchema,
  querySchema,
  dateSchema,
  registrySchema,
  contains,
  type RegistryInput,
  type RegistryRecord,
  type Enrollment,
  type Guardian,
  type Allocation,
  type Revision,
} from './schema';
function conflict(message: string): never {
  throw new AppError('REGISTRY_CONFLICT', 409, message);
}
function interval(start: string, end: string) {
  if (start >= end) conflict('End date must be after start date. End dates are exclusive.');
}
async function yearFor(db: Store, sectionId: string, tx?: Tx, allowDraft = false) {
  const section = await reference(db, sectionId, 'GradeSection', tx);
  if (section.data.kind !== 'GradeSection') throw new Error('INVALID_SECTION');
  const year = await reference(db, section.data.yearId, 'AcademicYear', tx);
  if (year.data.kind !== 'AcademicYear') throw new Error('INVALID_YEAR');
  if (year.data.state === 'Closed' || (!allowDraft && year.data.state !== 'Active'))
    conflict('An active academic year is required.');
  return { section, year, data: year.data };
}
async function validate(db: Store, data: RegistryInput, tx: Tx, existing?: RegistryRecord) {
  if ('start' in data) {
    interval(data.start, data.end);
  }
  if (existing) {
    if (existing.data.kind !== data.kind || existing.data.code !== data.code)
      conflict('Record kind and institutional identifier are immutable.');
    // Relationship corrections require a new record, preserving the original referenced history.
    for (const field of [
      'yearId',
      'gradeId',
      'programId',
      'sectionId',
      'subjectId',
      'userId',
    ] as const) {
      if (
        (existing.data as unknown as Record<string, unknown>)[field] !==
        (data as unknown as Record<string, unknown>)[field]
      )
        conflict(
          'Referenced relationships cannot be overwritten. Archive and create a corrected record.',
        );
    }
    if (
      'start' in data &&
      'start' in existing.data &&
      data.kind !== 'AcademicYear' &&
      (data.start !== existing.data.start || data.end !== existing.data.end)
    )
      conflict('Referenced date intervals are immutable; create a corrected record instead.');
  }
  if (data.kind === 'AcademicYear') {
    if (!existing && data.state !== 'Draft') conflict('Create academic years in Draft first.');
    if (existing?.data.kind === 'AcademicYear') {
      const before = existing.data;
      if (
        before.state !== data.state &&
        !(
          (before.state === 'Draft' && data.state === 'Active') ||
          (before.state === 'Active' && data.state === 'Closed')
        )
      )
        conflict('Academic year transition denied.');
      if (
        (before.start !== data.start || before.end !== data.end) &&
        (await db
          .collection<RegistryRecord>('registryRecords')
          .countDocuments({ schoolId: SCHOOL, 'data.yearId': existing._id }, { session: tx }))
      )
        conflict('Referenced academic calendar dates are immutable.');
    }
    if (
      data.state === 'Active' &&
      (await db.collection<RegistryRecord>('registryRecords').findOne(
        {
          schoolId: SCHOOL,
          'data.kind': 'AcademicYear',
          'data.state': 'Active',
          active: true,
          _id: { $ne: existing?._id ?? '' },
        },
        { session: tx },
      ))
    )
      conflict('Only one active academic year is allowed in this synthetic local configuration.');
  }
  if (data.kind === 'Term') {
    const year = await reference(db, data.yearId, 'AcademicYear', tx);
    if (
      year.data.kind !== 'AcademicYear' ||
      year.data.state === 'Closed' ||
      data.start < year.data.start ||
      data.end > year.data.end
    )
      conflict('Term must fit an open academic year.');
    if (
      await db.collection<RegistryRecord>('registryRecords').findOne(
        {
          schoolId: SCHOOL,
          'data.kind': 'Term',
          'data.yearId': data.yearId,
          active: true,
          'data.start': { $lt: data.end },
          'data.end': { $gt: data.start },
          _id: { $ne: existing?._id ?? '' },
        },
        { session: tx },
      )
    )
      conflict('Terms cannot overlap.');
  }
  if (data.kind === 'Grade') await reference(db, data.programId, 'Program', tx);
  if (data.kind === 'GradeSection') {
    const year = await reference(db, data.yearId, 'AcademicYear', tx);
    if (year.data.kind !== 'AcademicYear' || year.data.state === 'Closed')
      conflict('Section needs an open academic year.');
    await reference(db, data.gradeId, 'Grade', tx);
  }
  if (data.kind === 'ClassSubjectOffering') {
    const y = await yearFor(db, data.sectionId, tx, true);
    await reference(db, data.subjectId, 'Subject', tx);
    if (data.start < y.data.start || data.end > y.data.end)
      conflict('Offering must fit the academic year.');
    if (
      await db.collection<RegistryRecord>('registryRecords').findOne(
        {
          schoolId: SCHOOL,
          'data.kind': 'ClassSubjectOffering',
          'data.sectionId': data.sectionId,
          'data.subjectId': data.subjectId,
          active: true,
          'data.start': { $lt: data.end },
          'data.end': { $gt: data.start },
          _id: { $ne: existing?._id ?? '' },
        },
        { session: tx },
      )
    )
      conflict('Subject offerings cannot overlap for a section.');
  }
  if (['Student', 'Teacher', 'Staff'].includes(data.kind) && 'userId' in data && data.userId) {
    const user = await db
      .collection<User>('users')
      .findOne({ _id: data.userId, schoolId: SCHOOL, enabled: true }, { session: tx });
    const role = await db.collection<RoleAssignment>('roleAssignments').findOne(
      {
        userId: data.userId,
        schoolId: SCHOOL,
        roleId: data.kind,
        enabled: true,
        validFrom: { $lte: new Date() },
        validUntil: { $gt: new Date() },
      },
      { session: tx },
    );
    if (!user || !role) conflict('Link an enabled account with the matching active role.');
  }
  if (data.kind === 'Teacher') {
    for (const subject of data.eligibleSubjectIds) await reference(db, subject, 'Subject', tx);
    if (new Set(data.eligibleSubjectIds).size !== data.eligibleSubjectIds.length)
      conflict('Duplicate eligibility subject.');
    if (existing) {
      const allocations = await db
        .collection<Allocation>('scopeAssignments')
        .find(
          {
            schoolId: SCHOOL,
            teacherId: existing._id,
            revoked: false,
            validUntil: { $gt: localDate() },
          },
          { session: tx },
        )
        .toArray();
      if (
        allocations.some(
          (a) => !data.eligibilityVerified || !data.eligibleSubjectIds.includes(a.subjectId),
        )
      )
        conflict('Retire active teaching allocations before removing verified eligibility.');
    }
  }
}
function dto(row: RegistryRecord, full: boolean) {
  if (full) return { id: row._id, ...row.data, active: row.active, version: row.version };
  return {
    id: row._id,
    kind: row.data.kind,
    code: row.data.code,
    name: row.data.name,
    active: row.active,
  };
}
export async function createRecord(context: Context, raw: unknown, key: string) {
  const input = createSchema.parse(raw);
  return write(
    context,
    'registry.manage',
    key,
    { operation: 'create', ...input },
    async (db, tx, by) => {
      await validate(db, input.data, tx);
      const row: RegistryRecord = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        data: input.data,
        active: true,
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      await db.collection<RegistryRecord>('registryRecords').insertOne(row, { session: tx });
      await change(db, tx, by, row._id, input.reason, null, row);
      return { id: row._id, version: 1 };
    },
  );
}
export async function updateRecord(context: Context, id: string, raw: unknown, key: string) {
  idSchema.parse(id);
  const input = updateSchema.parse(raw);
  return write(
    context,
    'registry.manage',
    key,
    { operation: 'update', id, ...input },
    async (db, tx, by) => {
      const old = await db
        .collection<RegistryRecord>('registryRecords')
        .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
      if (!old) throw new AppError('NOT_FOUND', 404);
      if (old.version !== input.expectedVersion) conflict('Stale version. Reload before saving.');
      await validate(db, input.data, tx, old);
      if (!input.active) {
        const refFields = [
          'yearId',
          'gradeId',
          'programId',
          'sectionId',
          'subjectId',
          'eligibleSubjectIds',
        ];
        const dependent = await db
          .collection<RegistryRecord>('registryRecords')
          .findOne(
            { schoolId: SCHOOL, active: true, $or: refFields.map((f) => ({ [`data.${f}`]: id })) },
            { session: tx },
          );
        const enrollment = await db.collection<Enrollment>('enrollments').findOne(
          {
            schoolId: SCHOOL,
            end: { $gt: localDate() },
            $or: [{ studentId: id }, { sectionId: id }, { yearId: id }],
          },
          { session: tx },
        );
        const allocated = await db.collection<Allocation>('scopeAssignments').findOne(
          {
            schoolId: SCHOOL,
            revoked: false,
            validUntil: { $gt: localDate() },
            $or: [{ teacherId: id }, { offeringId: id }, { subjectId: id }, { sectionId: id }],
          },
          { session: tx },
        );
        if (dependent || enrollment || allocated)
          conflict('Active references prevent archiving this record.');
      }
      const next = {
        ...old,
        data: input.data,
        active: input.active,
        version: old.version + 1,
        updatedAt: new Date(),
      };
      await db
        .collection<RegistryRecord>('registryRecords')
        .replaceOne({ _id: id, version: old.version }, next, { session: tx });
      await change(db, tx, by, id, input.reason, old, next);
      return { id, version: next.version };
    },
  );
}
export async function listRecords(context: Context, raw: unknown) {
  const q = querySchema.parse(raw),
    db = await database(),
    a = await actor(context);
  let full = false;
  const manager = a.assignments.some((r) =>
    r.grants.some((g) => g.action === 'registry.manage' && ['office', 'school'].includes(g.scope)),
  );
  if (manager) {
    await authorize(context, 'registry.manage', { _id: SCHOOL, schoolId: SCHOOL });
    full = true;
  } else
    await authorize(context, 'registry.read', {
      _id: a.user._id,
      schoolId: SCHOOL,
      ownerId: a.user._id,
    });
  const filter = {
    schoolId: SCHOOL,
    'data.kind': q.kind,
    ...(q.active === 'all' ? {} : { active: q.active === 'true' }),
    ...(!full ? { 'data.userId': a.user._id } : {}),
    ...(q.q
      ? {
          $or: [
            { 'data.code': { $regex: q.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
            { 'data.name': { $regex: q.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
          ],
        }
      : {}),
  };
  const records = db.collection<RegistryRecord>('registryRecords');
  const total = await records.countDocuments(filter, { maxTimeMS: 3000 });
  const rows = await records
    .find(filter, { maxTimeMS: 3000 })
    .sort({ 'data.code': 1, _id: 1 })
    .skip((q.page - 1) * q.limit)
    .limit(q.limit)
    .toArray();
  return { rows: rows.map((r) => dto(r, full)), total, page: q.page, limit: q.limit };
}
export async function getRecord(context: Context, id: string) {
  idSchema.parse(id);
  const db = await database();
  const row = await db
    .collection<RegistryRecord>('registryRecords')
    .findOne({ _id: id, schoolId: SCHOOL });
  if (!row) throw new AppError('NOT_FOUND', 404);
  const a = await actor(context),
    manager = a.assignments.some((r) =>
      r.grants.some(
        (g) => g.action === 'registry.manage' && ['office', 'school'].includes(g.scope),
      ),
    );
  await authorize(context, manager ? 'registry.manage' : 'registry.read', {
    _id: id,
    schoolId: SCHOOL,
    ownerId: 'userId' in row.data ? row.data.userId : undefined,
  });
  return dto(row, manager);
}
export async function enroll(context: Context, raw: unknown, key: string) {
  const input = enrollmentSchema.parse(raw);
  return write(
    context,
    'registry.manage',
    key,
    { operation: 'enroll', ...input },
    async (db, tx, by) => {
      await reference(db, input.studentId, 'Student', tx);
      const y = await yearFor(db, input.sectionId, tx);
      interval(input.start, input.end);
      if (input.start < y.data.start || input.end > y.data.end)
        conflict('Enrollment must fit its academic year.');
      if (
        await db.collection<Enrollment>('enrollments').findOne(
          {
            schoolId: SCHOOL,
            studentId: input.studentId,
            start: { $lt: input.end },
            end: { $gt: input.start },
          },
          { session: tx },
        )
      )
        conflict('Enrollment dates overlap an existing membership.');
      const row: Enrollment = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        studentId: input.studentId,
        sectionId: input.sectionId,
        yearId: y.year._id,
        start: input.start,
        end: input.end,
        state: 'Active',
        version: 1,
        source: 'SyntheticLocal',
        createdAt: new Date(),
      };
      await db.collection<Enrollment>('enrollments').insertOne(row, { session: tx });
      await change(db, tx, by, row._id, input.reason, null, row);
      return { id: row._id, version: 1 };
    },
  );
}
export async function transitionEnrollment(
  context: Context,
  id: string,
  raw: unknown,
  key: string,
) {
  idSchema.parse(id);
  const input = transitionSchema.parse(raw);
  return write(
    context,
    'registry.manage',
    key,
    { operation: 'enrollment.transition', id, ...input },
    async (db, tx, by) => {
      const old = await db
        .collection<Enrollment>('enrollments')
        .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
      if (!old) throw new AppError('NOT_FOUND', 404);
      await yearFor(db, old.sectionId, tx);
      if (old.version !== input.expectedVersion || old.state !== 'Active')
        conflict('Only a current Active enrollment version can transition.');
      if (input.date <= old.start || input.date > old.end)
        conflict('Transition date must follow enrollment start and not exceed its exclusive end.');
      const next = { ...old, end: input.date, state: input.state, version: old.version + 1 };
      await db
        .collection<Enrollment>('enrollments')
        .replaceOne({ _id: id, version: old.version }, next, { session: tx });
      await change(db, tx, by, id, input.reason, old, next);
      if (input.state === 'Transferred') {
        if (!input.sectionId || input.sectionId === old.sectionId || input.date === old.end)
          conflict('Choose a different destination section and a date before the original end.');
        const y = await yearFor(db, input.sectionId, tx);
        if (y.year._id !== old.yearId)
          conflict(
            'Transfer must stay within the same academic year; use a separate next-year enrollment.',
          );
        const moved = {
          ...old,
          _id: randomUUID(),
          sectionId: input.sectionId,
          start: input.date,
          state: 'Active' as const,
          version: 1,
          createdAt: new Date(),
        };
        await db.collection<Enrollment>('enrollments').insertOne(moved, { session: tx });
        await change(db, tx, by, moved._id, input.reason, null, moved);
      } else if (input.sectionId) conflict('Destination is only valid for a transfer.');
      return { id, version: next.version };
    },
  );
}
export async function allocate(context: Context, raw: unknown, key: string) {
  const input = allocationSchema.parse(raw);
  return write(
    context,
    'registry.manage',
    key,
    { operation: 'allocate', ...input },
    async (db, tx, by) => {
      const teacher = await reference(db, input.teacherId, 'Teacher', tx),
        offering = await reference(db, input.offeringId, 'ClassSubjectOffering', tx);
      if (teacher.data.kind !== 'Teacher' || offering.data.kind !== 'ClassSubjectOffering')
        throw new Error('INVALID_ALLOCATION');
      await yearFor(db, offering.data.sectionId, tx);
      interval(input.start, input.end);
      if (
        !teacher.data.eligibilityVerified ||
        !teacher.data.eligibleSubjectIds.includes(offering.data.subjectId)
      )
        conflict('Explicit verified synthetic subject eligibility is required.');
      if (input.start < offering.data.start || input.end > offering.data.end)
        conflict('Allocation must fit the subject offering.');
      if (
        await db.collection<Allocation>('scopeAssignments').findOne(
          {
            schoolId: SCHOOL,
            offeringId: offering._id,
            revoked: false,
            validFrom: { $lt: input.end },
            validUntil: { $gt: input.start },
          },
          { session: tx },
        )
      )
        conflict('Another allocation overlaps this offering.');
      const row: Allocation = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        userId: teacher.data.userId,
        teacherId: teacher._id,
        offeringId: offering._id,
        sectionId: offering.data.sectionId,
        subjectId: offering.data.subjectId,
        validFrom: input.start,
        validUntil: input.end,
        revoked: false,
        version: 1,
      };
      await db.collection<Allocation>('scopeAssignments').insertOne(row, { session: tx });
      await db
        .collection<User>('users')
        .updateOne({ _id: row.userId, schoolId: SCHOOL }, { $inc: { fence: 1 } }, { session: tx });
      await change(db, tx, by, row._id, input.reason, null, row);
      return { id: row._id, version: 1 };
    },
  );
}
export async function roster(context: Context, sectionId: string, subjectId: string, date: string) {
  idSchema.parse(sectionId);
  idSchema.parse(subjectId);
  dateSchema.parse(date);
  const db = await database();
  await authorize(context, 'registry.roster', {
    _id: sectionId,
    schoolId: SCHOOL,
    sectionId,
    subjectId,
    effectiveDate: date,
  });
  const section = await reference(db, sectionId, 'GradeSection', undefined, false);
  if (section.data.kind !== 'GradeSection') throw new Error('INVALID_SECTION');
  const year = await reference(db, section.data.yearId, 'AcademicYear', undefined, false);
  if (year.data.kind !== 'AcademicYear' || !contains(year.data.start, year.data.end, date))
    conflict('Requested roster date is outside the academic year.');
  const offering = await db.collection<RegistryRecord>('registryRecords').findOne({
    schoolId: SCHOOL,
    'data.kind': 'ClassSubjectOffering',
    'data.sectionId': sectionId,
    'data.subjectId': subjectId,
    'data.start': { $lte: date },
    'data.end': { $gt: date },
  });
  if (!offering) conflict('No subject offering exists for this section and date.');
  const members = await db
    .collection<Enrollment>('enrollments')
    .find({ schoolId: SCHOOL, sectionId, start: { $lte: date }, end: { $gt: date } })
    .limit(501)
    .toArray();
  if (members.length > 500)
    throw new AppError(
      'ROSTER_LIMIT',
      409,
      'Roster exceeds the local operational limit; narrow the section.',
    );
  const students = await db
    .collection<RegistryRecord>('registryRecords')
    .find({
      schoolId: SCHOOL,
      _id: { $in: members.map((m) => m.studentId) },
      'data.kind': 'Student',
    })
    .sort({ 'data.code': 1 })
    .toArray();
  return {
    sectionId,
    subjectId,
    date,
    rows: students.map((s) => ({
      id: s._id,
      code: s.data.code,
      name: s.data.name,
      enrollmentId: members.find((m) => m.studentId === s._id)!._id,
    })),
  };
}
export async function enrollmentHistory(context: Context, studentId: string) {
  idSchema.parse(studentId);
  await getRecord(context, studentId);
  const db = await database();
  return db
    .collection<Enrollment>('enrollments')
    .find({ schoolId: SCHOOL, studentId }, { projection: { schoolId: 0, source: 0 } })
    .sort({ start: 1 })
    .limit(100)
    .toArray();
}
const revisionRecord = { _id: idSchema, schoolId: z.literal(SCHOOL), version: z.int().positive() };
const registryRevisionSnapshot = z.union([
  z.strictObject({
    ...revisionRecord,
    data: registrySchema,
    active: z.boolean(),
    createdAt: z.date(),
    updatedAt: z.date(),
  }),
  z.strictObject({
    ...revisionRecord,
    ...enrollmentSchema.omit({ reason: true }).shape,
    yearId: idSchema,
    state: z.enum(['Active', 'Transferred', 'Withdrawn', 'Completed']),
    source: z.literal('SyntheticLocal'),
    createdAt: z.date(),
  }),
  z.strictObject({
    ...revisionRecord,
    userId: idSchema,
    ...allocationSchema.pick({ teacherId: true, offeringId: true }).shape,
    sectionId: idSchema,
    subjectId: idSchema,
    validFrom: dateSchema,
    validUntil: dateSchema,
    revoked: z.boolean(),
  }),
  z.strictObject({
    ...revisionRecord,
    ...guardianSchema.pick({ studentId: true, consentStatus: true, consentScopes: true }).shape,
    encryptedContact: z.string(),
    updatedAt: z.date(),
  }),
]);

export async function revisions(context: Context, id: string) {
  idSchema.parse(id);
  const db = await database(),
    resource = { _id: id, schoolId: SCHOOL };
  await authorize(context, 'registry.manage', resource, { db });
  // Several modules write to this audit collection. A guessed resource ID is
  // not authority to see a different module's before/after snapshots.
  const rows = await db
    .collection<Revision>('registryRevisions')
    .find(
      { schoolId: SCHOOL, resourceId: id },
      {
        projection: {
          _id: 1,
          schoolId: 1,
          resourceId: 1,
          actorId: 1,
          at: 1,
          reason: 1,
          before: 1,
          after: 1,
        },
      },
    )
    .sort({ at: -1 })
    .limit(50)
    .toArray();
  const allowed = [];
  for (const row of rows) {
    const before = registryRevisionSnapshot.nullable().safeParse(row.before);
    const after = registryRevisionSnapshot.safeParse(row.after);
    if (
      !before.success ||
      !after.success ||
      after.data._id !== id ||
      (before.data && before.data._id !== id)
    )
      continue;
    if ('encryptedContact' in after.data || (before.data && 'encryptedContact' in before.data)) {
      await authorize(
        context,
        'registry.guardian',
        { ...resource, classification: 'guardian' },
        { db },
      );
    }
    allowed.push({ ...row, before: before.data, after: after.data });
  }
  await authorize(context, 'registry.manage', resource, { db });
  return allowed;
}
export async function saveGuardian(context: Context, raw: unknown, key: string) {
  const input = guardianSchema.parse(raw);
  return write(
    context,
    'registry.guardian',
    key,
    { operation: 'guardian', ...input },
    async (db, tx, by) => {
      await reference(db, input.studentId, 'Student', tx);
      // Contact and consent are separate: granting consent never queues a message.
      const row: Guardian = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        studentId: input.studentId,
        encryptedContact: encrypt(JSON.stringify({ name: input.name, contact: input.contact })),
        consentStatus: input.consentStatus,
        consentScopes: input.consentScopes,
        version: 1,
        updatedAt: new Date(),
      };
      await db.collection<Guardian>('guardianContacts').insertOne(row, { session: tx });
      await change(db, tx, by, row._id, input.reason, null, row);
      return { id: row._id, version: 1 };
    },
  );
}
export async function guardians(context: Context, studentId: string) {
  idSchema.parse(studentId);
  await authorize(context, 'registry.guardian', {
    _id: studentId,
    schoolId: SCHOOL,
    classification: 'guardian',
  });
  const rows = await (
    await database()
  )
    .collection<Guardian>('guardianContacts')
    .find({ schoolId: SCHOOL, studentId })
    .limit(20)
    .toArray();
  return rows.map((r) => ({
    id: r._id,
    version: r.version,
    studentId: r.studentId,
    consentStatus: r.consentStatus,
    consentScopes: r.consentScopes,
    ...z
      .object({ name: z.string(), contact: z.string() })
      .parse(JSON.parse(decrypt(r.encryptedContact))),
  }));
}
export async function updateGuardian(context: Context, id: string, raw: unknown, key: string) {
  idSchema.parse(id);
  const input = guardianUpdateSchema.parse(raw);
  return write(
    context,
    'registry.guardian',
    key,
    { operation: 'guardian.update', id, ...input },
    async (db, tx, by) => {
      const old = await db
        .collection<Guardian>('guardianContacts')
        .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
      if (!old) throw new AppError('NOT_FOUND', 404);
      if (old.version !== input.expectedVersion || old.studentId !== input.studentId)
        conflict('Reload the guardian record; ownership is immutable.');
      const next = {
        ...old,
        encryptedContact: encrypt(JSON.stringify({ name: input.name, contact: input.contact })),
        consentStatus: input.consentStatus,
        consentScopes: input.consentScopes,
        version: old.version + 1,
        updatedAt: new Date(),
      };
      await db
        .collection<Guardian>('guardianContacts')
        .replaceOne({ _id: id, version: old.version }, next, { session: tx });
      await change(db, tx, by, id, input.reason, old, next);
      return { id, version: next.version };
    },
  );
}
export async function accountChoices(context: Context) {
  await authorize(context, 'registry.manage', { _id: SCHOOL, schoolId: SCHOOL });
  const db = await database();
  const users = await db
    .collection<User>('users')
    .find({ schoolId: SCHOOL, enabled: true }, { projection: { _id: 1, displayName: 1 } })
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();
  const roles = await db
    .collection<RoleAssignment>('roleAssignments')
    .find({
      schoolId: SCHOOL,
      enabled: true,
      userId: { $in: users.map((u) => u._id) },
      validFrom: { $lte: new Date() },
      validUntil: { $gt: new Date() },
    })
    .toArray();
  return users.map((u) => ({
    id: u._id,
    name: u.displayName,
    roles: roles.filter((r) => r.userId === u._id).map((r) => r.roleId),
  }));
}
export async function allocations(context: Context) {
  const a = await actor(context),
    manager = a.assignments.some((r) =>
      r.grants.some(
        (g) => g.action === 'registry.manage' && ['office', 'school'].includes(g.scope),
      ),
    );
  await authorize(context, manager ? 'registry.manage' : 'registry.read', {
    _id: a.user._id,
    schoolId: SCHOOL,
    ownerId: a.user._id,
  });
  const db = await database();
  const rows = await db
    .collection<Allocation>('scopeAssignments')
    .find({
      schoolId: SCHOOL,
      teacherId: { $exists: true },
      ...(manager ? {} : { userId: a.user._id }),
    })
    .sort({ validFrom: -1 })
    .limit(100)
    .toArray();
  const ids = rows.flatMap((r) => [r.sectionId, r.subjectId, r.teacherId, r.offeringId]),
    records = await db
      .collection<RegistryRecord>('registryRecords')
      .find({ schoolId: SCHOOL, _id: { $in: ids } })
      .toArray();
  return rows.map((r) => ({
    ...r,
    sectionName: records.find((x) => x._id === r.sectionId)?.data.name ?? 'Historical section',
    subjectName: records.find((x) => x._id === r.subjectId)?.data.name ?? 'Historical subject',
    teacherName: records.find((x) => x._id === r.teacherId)?.data.name ?? 'Historical teacher',
  }));
}
export async function retireAllocation(context: Context, id: string, raw: unknown, key: string) {
  idSchema.parse(id);
  const input = z
    .object({ expectedVersion: z.number().int().positive(), reason: z.string().min(5).max(300) })
    .strict()
    .parse(raw);
  return write(
    context,
    'registry.manage',
    key,
    { operation: 'allocation.retire', id, ...input },
    async (db, tx, by) => {
      const old = await db
        .collection<Allocation>('scopeAssignments')
        .findOne({ _id: id, schoolId: SCHOOL, teacherId: { $exists: true } }, { session: tx });
      if (!old) throw new AppError('NOT_FOUND', 404);
      if (old.version !== input.expectedVersion || old.revoked)
        conflict('Allocation changed; reload.');
      const next = { ...old, revoked: true, version: old.version + 1 };
      await db
        .collection<Allocation>('scopeAssignments')
        .replaceOne({ _id: id, version: old.version }, next, { session: tx });
      await db
        .collection<User>('users')
        .updateOne(
          { _id: old.userId, schoolId: SCHOOL },
          { $inc: { authorizationVersion: 1, fence: 1 } },
          { session: tx },
        );
      await db.collection('sessions').deleteMany({ userId: old.userId }, { session: tx });
      await change(db, tx, by, id, input.reason, old, next);
      return { id, version: next.version };
    },
  );
}
export { yearFor };
