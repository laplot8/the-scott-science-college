import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { database, write, change, reference, type Store, type Tx } from '../registry/store';
import { actor, authorize, idSchema, localDate } from '../identity/policy';
import {
  SCHOOL,
  type Context,
  type Resource,
  type User,
  type RoleAssignment,
} from '../identity/types';
import { ownPerson, enrolled } from '../academic';
import { digest } from '../identity/crypto';
import { AppError } from '../http';
import {
  contains,
  dateSchema,
  type RegistryRecord,
  type Enrollment,
  type Revision,
} from '../registry/schema';
import { addDays, type TeachingAssignment, type Setting } from '../scheduling/schema';
import {
  assessmentInput,
  saveInput,
  decisionInput,
  reviewInput,
  schemeInput,
  policyInput,
  grade,
  points,
  type Assessment,
  type Mark,
  type Publication,
  type GradeScheme,
  type AssessmentPolicy,
} from './schema';
function conflict(message: string): never {
  throw new AppError('ASSESSMENT_CONFLICT', 409, message);
}
export async function assessmentPolicy(db: Store, tx?: Tx) {
  const p = await db
    .collection<AssessmentPolicy>('assessmentPolicies')
    .findOne({ schoolId: SCHOOL, active: true }, { session: tx });
  if (!p?.syntheticOnly || !p.independentReview || p.reviewerRole !== 'Principal')
    throw new AppError('POLICY_PENDING', 409);
  return p;
}
export async function assignmentContext(db: Store, id: string, date: string, tx?: Tx) {
  idSchema.parse(id);
  const a = await db
    .collection<TeachingAssignment>('scopeAssignments')
    .findOne({ _id: id, schoolId: SCHOOL, revoked: false }, { session: tx });
  if (!a || !contains(a.validFrom, a.validUntil, date) || !a.eligibilityId)
    throw new AppError('ASSIGNMENT_REVOKED', 403);
  const offering = await reference(db, a.offeringId, 'ClassSubjectOffering', tx),
    section = await reference(db, a.sectionId, 'GradeSection', tx),
    teacher = await reference(db, a.teacherId, 'Teacher', tx);
  if (
    offering.data.kind !== 'ClassSubjectOffering' ||
    section.data.kind !== 'GradeSection' ||
    teacher.data.kind !== 'Teacher'
  )
    conflict('Invalid academic context.');
  const year = await reference(db, section.data.yearId, 'AcademicYear', tx),
    eligibility = await db
      .collection<Setting>('scheduleSettings')
      .findOne({ _id: a.eligibilityId, schoolId: SCHOOL, active: true }, { session: tx });
  if (
    year.data.kind !== 'AcademicYear' ||
    year.data.state !== 'Active' ||
    !contains(year.data.start, year.data.end, date) ||
    offering.data.sectionId !== a.sectionId ||
    offering.data.subjectId !== a.subjectId ||
    !contains(offering.data.start, offering.data.end, date) ||
    teacher.data.userId !== a.userId ||
    !teacher.data.eligibilityVerified ||
    !teacher.data.eligibleSubjectIds.includes(a.subjectId) ||
    eligibility?.data.kind !== 'TeacherEligibility' ||
    !eligibility.data.verified ||
    eligibility.data.teacherId !== a.teacherId ||
    eligibility.data.subjectId !== a.subjectId ||
    !contains(eligibility.data.start, eligibility.data.end, date)
  )
    conflict('Current verified academic references are required.');
  const user = await db
      .collection<User>('users')
      .findOne({ _id: a.userId, schoolId: SCHOOL, enabled: true }, { session: tx }),
    role = await db.collection<RoleAssignment>('roleAssignments').findOne(
      {
        userId: a.userId,
        schoolId: SCHOOL,
        roleId: 'Teacher',
        enabled: true,
        validFrom: { $lte: new Date() },
        validUntil: { $gt: new Date() },
      },
      { session: tx },
    );
  if (!user || !role) throw new AppError('TEACHER_INACTIVE', 403);
  if (tx)
    await db
      .collection<User>('users')
      .updateOne(
        { _id: user._id, authorizationVersion: user.authorizationVersion, enabled: true },
        { $inc: { fence: 1 } },
        { session: tx },
      );
  return {
    a,
    year,
    section,
    teacher,
    resource: {
      _id: a._id,
      schoolId: SCHOOL,
      sectionId: a.sectionId,
      subjectId: a.subjectId,
      effectiveDate: date,
      ownerId: a.userId,
    } satisfies Resource,
  };
}
async function working(context: Context, id: string, db: Store, tx?: Tx, review = false) {
  idSchema.parse(id);
  const a = await db
    .collection<Assessment>('assessments')
    .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
  if (!a) throw new AppError('NOT_FOUND', 404);
  const c = await assignmentContext(db, a.assignmentId, a.date, tx),
    who = await actor(context, db, tx);
  if (
    c.a.userId !== a.teacherUserId ||
    c.a.offeringId !== a.offeringId ||
    c.a.sectionId !== a.sectionId ||
    c.a.subjectId !== a.subjectId
  )
    conflict('Academic references changed.');
  if (!review && who.user._id !== a.teacherUserId) throw new AppError('FORBIDDEN', 403);
  await authorize(context, review ? 'assessment.review' : 'assessment.write', c.resource, {
    db,
    tx,
  });
  return { a, resource: { ...c.resource, _id: id }, who };
}
async function roster(db: Store, a: { sectionId: string; date: string }, tx?: Tx) {
  const memberships = await db
    .collection<Enrollment>('enrollments')
    .find(
      { schoolId: SCHOOL, sectionId: a.sectionId, start: { $lte: a.date }, end: { $gt: a.date } },
      { session: tx },
    )
    .sort({ studentId: 1 })
    .limit(201)
    .toArray();
  if (
    !memberships.length ||
    memberships.length > 200 ||
    new Set(memberships.map((e) => e.studentId)).size !== memberships.length
  )
    conflict('A unique eligible roster of1–200 students is required.');
  const people = await db
    .collection<RegistryRecord>('registryRecords')
    .find(
      {
        schoolId: SCHOOL,
        active: true,
        _id: { $in: memberships.map((e) => e.studentId) },
        'data.kind': 'Student',
      },
      { session: tx },
    )
    .sort({ _id: 1 })
    .toArray();
  if (people.length !== memberships.length) conflict('Roster contains inactive profiles.');
  return {
    people,
    hash: digest(
      JSON.stringify(
        people.map((p) => [p._id, p.version, memberships.find((e) => e.studentId === p._id)]),
      ),
    ),
  };
}
async function currentMarks(db: Store, a: Assessment, tx?: Tx) {
  return db
    .collection<Mark>('assessmentMarks')
    .find({ schoolId: SCHOOL, assessmentId: a._id, revision: a.workRevision }, { session: tx })
    .sort({ code: 1 })
    .toArray();
}
async function checkRoster(db: Store, a: Assessment, tx?: Tx) {
  if ((await roster(db, a, tx)).hash !== a.rosterHash)
    conflict(
      'Dated roster changed. Return to registry authority; source records must be reconciled before publication.',
    );
}
async function writable(db: Store, a: Assessment, tx: Tx) {
  if (a.state !== 'Draft') conflict('Only Draft marks are editable.');
  const p = await assessmentPolicy(db, tx);
  if (
    a.date < addDays(localDate(), -(a.correction ? p.correctionDays : p.editDays)) ||
    a.date > localDate()
  )
    conflict('Date is outside the labelled synthetic edit window.');
  await checkRoster(db, a, tx);
}
export async function createAssessment(context: Context, raw: unknown, key: string) {
  const v = assessmentInput.parse(raw);
  return write(
    context,
    'assessment.write',
    key,
    v,
    async (db, tx, by) => {
      const c = await assignmentContext(db, v.assignmentId, v.date, tx);
      if (c.a.userId !== by) throw new AppError('FORBIDDEN', 403);
      const term = await reference(db, v.termId, 'Term', tx);
      if (
        term.data.kind !== 'Term' ||
        term.data.yearId !== c.year._id ||
        !contains(term.data.start, term.data.end, v.date)
      )
        conflict('Term must cover the assessment date and year.');
      if (
        v.schemeId &&
        !(await db
          .collection<GradeScheme>('gradeSchemes')
          .findOne({ _id: v.schemeId, schoolId: SCHOOL, syntheticOnly: true }, { session: tx }))
      )
        throw new AppError(
          'POLICY_PENDING',
          409,
          'Select an explicitly configured synthetic grading version or omit grading.',
        );
      const r = await roster(db, { sectionId: c.a.sectionId, date: v.date }, tx),
        now = new Date();
      const a: Assessment = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        version: 1,
        workRevision: 1,
        yearId: c.year._id,
        termId: v.termId,
        assignmentId: c.a._id,
        offeringId: c.a.offeringId,
        sectionId: c.a.sectionId,
        subjectId: c.a.subjectId,
        subjectName: (await reference(db, c.a.subjectId, 'Subject', tx)).data.name,
        sectionName: c.section.data.name,
        termName: term.data.name,
        teacherUserId: by,
        teacherId: c.a.teacherId,
        date: v.date,
        kind: v.kind,
        title: v.title,
        maximumUnits: v.maximum,
        ...(v.schemeId ? { schemeId: v.schemeId } : {}),
        rosterHash: r.hash,
        state: 'Draft',
        correction: false,
        createdAt: now,
        updatedAt: now,
        updatedBy: by,
      };
      await writable(db, a, tx);
      await db.collection<Assessment>('assessments').insertOne(a, { session: tx });
      await db.collection<Mark>('assessmentMarks').insertMany(
        r.people.map((p) => ({
          _id: randomUUID(),
          schoolId: SCHOOL,
          assessmentId: a._id,
          revision: 1,
          studentId: p._id,
          ...(p.data.kind === 'Student' && p.data.userId ? { ownerId: p.data.userId } : {}),
          code: p.data.code,
          name: p.data.name,
          status: 'NotRecorded' as const,
          remark: '',
          version: 1,
        })),
        { session: tx },
      );
      await change(db, tx, by, a._id, v.reason, null, a);
      return { id: a._id, version: 1 };
    },
    async (db, tx) => (await assignmentContext(db, v.assignmentId, v.date, tx)).resource,
  );
}
export async function saveMarks(context: Context, id: string, raw: unknown, key: string) {
  const v = saveInput.parse(raw);
  return write(
    context,
    'assessment.write',
    key,
    { id, ...v },
    async (db, tx, by) => {
      const { a } = await working(context, id, db, tx);
      if (a.version !== v.version) conflict('A newer assessment revision exists. Reload.');
      await writable(db, a, tx);
      if (new Set(v.marks.map((m) => m.studentId)).size !== v.marks.length)
        conflict('Duplicate stable student ID.');
      const marks = await currentMarks(db, a, tx);
      const replacements: {
          replaceOne: { filter: { _id: string; version: number }; replacement: Mark };
        }[] = [],
        revisions: Revision[] = [];
      for (const m of v.marks) {
        const old = marks.find((r) => r.studentId === m.studentId);
        if (!old) conflict('Student ID is outside the dated roster.');
        if (m.score !== undefined && m.score > a.maximumUnits)
          conflict('Obtained points exceed maximum.');
        const next: Mark = {
          ...old,
          status: m.status,
          remark: m.remark,
          enteredBy: by,
          enteredAt: new Date(),
          version: old.version + 1,
        };
        delete next.scoreUnits;
        if (m.score !== undefined) next.scoreUnits = m.score;
        replacements.push({
          replaceOne: { filter: { _id: old._id, version: old.version }, replacement: next },
        });
        revisions.push({
          _id: randomUUID(),
          schoolId: SCHOOL,
          resourceId: old._id,
          actorId: by,
          reason: v.reason,
          before: old,
          after: next,
          at: new Date(),
        });
      }
      const changed = await db
        .collection<Mark>('assessmentMarks')
        .bulkWrite(replacements, { session: tx, ordered: true });
      if (changed.matchedCount !== replacements.length)
        conflict('Marks changed during this operation. Reload.');
      await db.collection<Revision>('registryRevisions').insertMany(revisions, { session: tx });
      await db
        .collection<Assessment>('assessments')
        .updateOne(
          { _id: id, version: v.version },
          { $inc: { version: 1 }, $set: { updatedAt: new Date(), updatedBy: by } },
          { session: tx },
        );
      return { id, version: v.version + 1 };
    },
    async (db, tx) => (await working(context, id, db, tx)).resource,
  );
}
export async function submitAssessment(context: Context, id: string, raw: unknown, key: string) {
  const v = decisionInput.parse(raw);
  return write(
    context,
    'assessment.write',
    key,
    { id, ...v, action: 'Submit' },
    async (db, tx, by) => {
      const { a } = await working(context, id, db, tx);
      if (a.version !== v.version) conflict('A newer version exists.');
      await writable(db, a, tx);
      const next: Assessment = {
        ...a,
        state: 'InReview',
        version: a.version + 1,
        submittedBy: by,
        submittedAt: new Date(),
        updatedAt: new Date(),
      };
      await db
        .collection<Assessment>('assessments')
        .replaceOne({ _id: id, version: v.version }, next, { session: tx });
      await change(db, tx, by, id, v.reason, a, next);
      return { id, version: next.version };
    },
    async (db, tx) => (await working(context, id, db, tx)).resource,
  );
}
export async function reviewAssessment(context: Context, id: string, raw: unknown, key: string) {
  const v = reviewInput.parse(raw);
  return write(
    context,
    'assessment.review',
    key,
    { id, ...v },
    async (db, tx, by) => {
      const { a, who } = await working(context, id, db, tx, true);
      if (a.version !== v.version || a.state !== 'InReview')
        conflict('Only the current InReview revision can be reviewed.');
      if (
        by === a.submittedBy ||
        by === a.updatedBy ||
        !who.assignments.some((r) => r.roleId === 'Principal')
      )
        throw new AppError(
          'SELF_REVIEW_DENIED',
          403,
          'A different explicitly authorized Principal must review.',
        );
      const p = await assessmentPolicy(db, tx);
      await checkRoster(db, a, tx);
      const marks = await currentMarks(db, a, tx);
      if (v.decision === 'Publish') {
        if (!p.allowNotRecorded && marks.some((m) => m.status === 'NotRecorded'))
          conflict('Synthetic policy requires explicit recorded states for the full roster.');
        if (
          marks.some(
            (m) =>
              m.status === 'Scored' &&
              (m.scoreUnits === undefined || m.scoreUnits < 0 || m.scoreUnits > a.maximumUnits),
          )
        )
          conflict('Invalid source marks.');
        const scheme = a.schemeId
          ? await db
              .collection<GradeScheme>('gradeSchemes')
              .findOne({ _id: a.schemeId, schoolId: SCHOOL, syntheticOnly: true }, { session: tx })
          : undefined;
        if (a.schemeId && !scheme) throw new AppError('POLICY_PENDING', 409);
        const previous = a.currentPublicationId
          ? await db
              .collection<Publication>('assessmentPublications')
              .findOne({ _id: a.currentPublicationId, schoolId: SCHOOL }, { session: tx })
          : null;
        const publication: Publication = {
          _id: randomUUID(),
          schoolId: SCHOOL,
          assessmentId: id,
          number: (previous?.number ?? 0) + 1,
          assessment: { ...a },
          marks,
          ...(scheme ? { scheme } : {}),
          policy: p,
          sourceHash: digest(JSON.stringify({ a, marks, scheme })),
          reviewerId: by,
          publishedAt: new Date(),
          ...(previous ? { supersedes: previous._id } : {}),
        };
        await db
          .collection<Publication>('assessmentPublications')
          .insertOne(publication, { session: tx });
        const next: Assessment = {
          ...a,
          version: a.version + 1,
          state: previous ? 'Corrected' : 'Published',
          currentPublicationId: publication._id,
          updatedAt: new Date(),
        };
        await db
          .collection<Assessment>('assessments')
          .replaceOne({ _id: id, version: v.version }, next, { session: tx });
        await change(db, tx, by, id, v.reason, a, next);
        await db.collection('outboxEvents').insertOne(
          {
            id: randomUUID(),
            kind: 'assessment-published',
            schoolId: SCHOOL,
            resourceId: id,
            revision: publication.number,
            state: 'PendingInternal',
            attempt: 0,
            createdAt: new Date(),
          },
          { session: tx },
        );
        return { id, version: next.version, publicationId: publication._id };
      }
      const next: Assessment = {
        ...a,
        state: 'Draft',
        version: a.version + 1,
        updatedAt: new Date(),
      };
      await db
        .collection<Assessment>('assessments')
        .replaceOne({ _id: id, version: v.version }, next, { session: tx });
      await change(db, tx, by, id, v.reason, a, next);
      return { id, version: next.version };
    },
    async (db, tx) => (await working(context, id, db, tx, true)).resource,
  );
}
export async function beginCorrection(context: Context, id: string, raw: unknown, key: string) {
  const v = decisionInput.parse(raw);
  return write(
    context,
    'assessment.write',
    key,
    { id, ...v, action: 'Correct' },
    async (db, tx, by) => {
      const { a } = await working(context, id, db, tx);
      if (
        a.version !== v.version ||
        !['Published', 'Corrected'].includes(a.state) ||
        !a.currentPublicationId
      )
        conflict('Start a correction from the current publication.');
      const publication = await db
        .collection<Publication>('assessmentPublications')
        .findOne({ _id: a.currentPublicationId, schoolId: SCHOOL }, { session: tx });
      if (!publication) conflict('Source publication missing.');
      const next: Assessment = {
        ...a,
        state: 'Draft',
        correction: true,
        workRevision: a.workRevision + 1,
        version: a.version + 1,
        updatedBy: by,
        updatedAt: new Date(),
      };
      await writable(db, next, tx);
      await db.collection<Mark>('assessmentMarks').insertMany(
        publication.marks.map((m) => ({
          ...m,
          _id: randomUUID(),
          revision: next.workRevision,
          version: 1,
        })),
        { session: tx },
      );
      await db
        .collection<Assessment>('assessments')
        .replaceOne({ _id: id, version: v.version }, next, { session: tx });
      await change(db, tx, by, id, v.reason, a, next);
      return { id, version: next.version };
    },
    async (db, tx) => (await working(context, id, db, tx)).resource,
  );
}
export async function createScheme(context: Context, raw: unknown, key: string) {
  const v = schemeInput.parse(raw);
  return write(context, 'assessment.policy', key, v, async (db, tx, by) => {
    const scheme: GradeScheme = {
      _id: randomUUID(),
      schoolId: SCHOOL,
      version: 1,
      name: v.name,
      syntheticOnly: true,
      rounding: 'HalfUpToBasisPoint',
      bands: v.bands,
      createdAt: new Date(),
      createdBy: by,
    };
    await db.collection<GradeScheme>('gradeSchemes').insertOne(scheme, { session: tx });
    await change(db, tx, by, scheme._id, v.reason, null, scheme);
    return { id: scheme._id, version: 1 };
  });
}
export async function updatePolicy(context: Context, raw: unknown, key: string) {
  const v = policyInput.parse(raw);
  return write(context, 'assessment.policy', key, v, async (db, tx, by) => {
    const old = await assessmentPolicy(db, tx);
    if (old.version !== v.version) conflict('Policy changed.');
    const next: AssessmentPolicy = {
      ...old,
      _id: randomUUID(),
      version: old.version + 1,
      editDays: v.editDays,
      correctionDays: v.correctionDays,
      allowNotRecorded: v.allowNotRecorded,
    };
    await db
      .collection<AssessmentPolicy>('assessmentPolicies')
      .updateOne({ _id: old._id, active: true }, { $set: { active: false } }, { session: tx });
    await db.collection<AssessmentPolicy>('assessmentPolicies').insertOne(next, { session: tx });
    await change(db, tx, by, next._id, v.reason, old, next);
    return { id: next._id, version: next.version };
  });
}
function resultDto(p: Publication, m: Mark) {
  return {
    assessmentId: p.assessmentId,
    publicationId: p._id,
    publicationNumber: p.number,
    title: p.assessment.title,
    kind: p.assessment.kind,
    date: p.assessment.date,
    subjectId: p.assessment.subjectId,
    subjectName: p.assessment.subjectName,
    termName: p.assessment.termName,
    termId: p.assessment.termId,
    status: m.status,
    scoreUnits: m.scoreUnits ?? null,
    maximumUnits: p.assessment.maximumUnits,
    remark: m.remark,
    publishedAt: p.publishedAt.toISOString(),
    grading: p.scheme
      ? { id: p.scheme._id, name: p.scheme.name, version: p.scheme.version, syntheticOnly: true }
      : null,
    ...(m.status === 'Scored' && m.scoreUnits !== undefined
      ? grade(m.scoreUnits, p.assessment.maximumUnits, p.scheme)
      : { percentageBasisPoints: null, grade: null }),
  };
}
export async function studentResults(context: Context, query: Record<string, string> = {}) {
  const q = z
      .object({
        from: dateSchema.optional(),
        to: dateSchema.optional(),
        subjectId: idSchema.optional(),
        history: z.enum(['true', 'false']).default('false'),
      })
      .strict()
      .parse(query),
    db = await database(),
    own = await ownPerson(db, context),
    person = own.rows.find((p) => p.data.kind === 'Student');
  if (!person) throw new AppError('FORBIDDEN', 403);
  await authorize(
    context,
    'assessment.read',
    { _id: person._id, schoolId: SCHOOL, ownerId: own.actor.user._id },
    { db },
  );
  const pubs = await db
    .collection<Publication>('assessmentPublications')
    .find({
      schoolId: SCHOOL,
      'marks.studentId': person._id,
      ...(q.subjectId ? { 'assessment.subjectId': q.subjectId } : {}),
      ...(q.from || q.to
        ? {
            'assessment.date': {
              ...(q.from ? { $gte: q.from } : {}),
              ...(q.to ? { $lte: q.to } : {}),
            },
          }
        : {}),
    })
    .sort({ publishedAt: -1, _id: 1 })
    .limit(1001)
    .toArray();
  if (pubs.length > 1000) conflict('Refine filters; local result limit1000.');
  const heads = await db
    .collection<Assessment>('assessments')
    .find({ schoolId: SCHOOL, _id: { $in: pubs.map((p) => p.assessmentId) } })
    .project<{ _id: string; currentPublicationId?: string }>({
      _id: 1,
      currentPublicationId: 1,
    })
    .toArray();
  const rows: ReturnType<typeof resultDto>[] = [];
  for (const p of pubs) {
    if (!(await enrolled(db, person._id, p.assessment.sectionId, p.assessment.date))) continue;
    const mark = p.marks.find(
      (m) => m.studentId === person._id && m.ownerId === own.actor.user._id,
    );
    if (!mark) continue;
    if (
      q.history === 'false' &&
      heads.find((a) => a._id === p.assessmentId)?.currentPublicationId !== p._id
    )
      continue;
    rows.push(resultDto(p, mark));
  }
  const currentRows = rows.filter(
    (r) => heads.find((a) => a._id === r.assessmentId)?.currentPublicationId === r.publicationId,
  );
  const scored = currentRows.filter((r) => r.status === 'Scored'),
    units = scored.reduce((n, r) => n + r.scoreUnits!, 0),
    maximum = scored.reduce((n, r) => n + r.maximumUnits, 0),
    complete =
      currentRows.length > 0 && currentRows.every((r) => ['Scored', 'Exempt'].includes(r.status));
  const oneScheme = scored[0]?.grading?.id,
    schemeConsistent = !!oneScheme && scored.every((r) => r.grading?.id === oneScheme),
    scheme = schemeConsistent ? pubs.find((p) => p.scheme?._id === oneScheme)?.scheme : undefined;
  return {
    rows,
    summary: {
      recorded: scored.length,
      notRecorded: currentRows.filter((r) => r.status === 'NotRecorded').length,
      absent: currentRows.filter((r) => r.status === 'Absent').length,
      exempt: currentRows.filter((r) => r.status === 'Exempt').length,
      totalUnits: units,
      assessedMaximumUnits: maximum,
      complete,
      ...(complete && scheme && maximum
        ? grade(units, maximum, scheme)
        : { percentageBasisPoints: null, grade: null }),
    },
  };
}
export async function assessmentView(context: Context) {
  const db = await database(),
    who = await actor(context, db),
    teacher = who.assignments.some((r) => r.grants.some((g) => g.action === 'assessment.write')),
    reviewer = who.assignments.some((r) => r.grants.some((g) => g.action === 'assessment.review')),
    monitor = who.assignments.some((r) => r.grants.some((g) => g.action === 'assessment.monitor'));
  if (!teacher && !reviewer && !monitor)
    return {
      mode: 'Student' as const,
      results: await studentResults(context),
      assessments: [],
      assignments: [],
      terms: [],
      schemes: [],
      policy: null,
      aggregate: null,
    };
  await authorize(
    context,
    reviewer ? 'assessment.review' : monitor ? 'assessment.monitor' : 'assessment.read',
    { _id: SCHOOL, schoolId: SCHOOL, ownerId: who.user._id },
    { db },
  );
  const records = await db
    .collection<Assessment>('assessments')
    .find({ schoolId: SCHOOL, ...(!reviewer && !monitor ? { teacherUserId: who.user._id } : {}) })
    .sort({ updatedAt: -1 })
    .limit(201)
    .toArray();
  if (records.length > 200) conflict('Local assessment list limit200.');
  const assessments = [];
  for (const a of records) {
    const own = teacher && a.teacherUserId === who.user._id;
    if (!own && (!reviewer || a.state !== 'InReview')) continue;
    try {
      await working(context, a._id, db, undefined, !own);
      const marks = await currentMarks(db, a);
      assessments.push({
        ...a,
        createdAt: a.createdAt.toISOString(),
        updatedAt: a.updatedAt.toISOString(),
        submittedAt: a.submittedAt?.toISOString(),
        marks: marks.map(({ enteredAt, ...m }) => ({ ...m, enteredAt: enteredAt?.toISOString() })),
      });
    } catch (e) {
      if (!(e instanceof AppError && [403, 409].includes(e.status))) throw e;
    }
  }
  const assignments = [];
  if (teacher)
    for (const a of await db
      .collection<TeachingAssignment>('scopeAssignments')
      .find({ schoolId: SCHOOL, userId: who.user._id, revoked: false })
      .limit(201)
      .toArray()) {
      try {
        const date =
            localDate() < a.validFrom
              ? a.validFrom
              : localDate() >= a.validUntil
                ? addDays(a.validUntil, -1)
                : localDate(),
          c = await assignmentContext(db, a._id, date);
        assignments.push({
          id: a._id,
          sectionId: a.sectionId,
          subjectId: a.subjectId,
          yearId: c.year._id,
          label: `${c.section.data.name} · ${(await reference(db, a.subjectId, 'Subject')).data.name}`,
          start: a.validFrom,
          end: a.validUntil,
        });
      } catch (e) {
        if (!(e instanceof AppError && [403, 409].includes(e.status))) throw e;
      }
    }
  const terms = await db
      .collection<RegistryRecord>('registryRecords')
      .find({ schoolId: SCHOOL, active: true, 'data.kind': 'Term' })
      .limit(200)
      .toArray(),
    schemes = await db
      .collection<GradeScheme>('gradeSchemes')
      .find({ schoolId: SCHOOL, syntheticOnly: true })
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();
  let aggregate = null;
  if (monitor) {
    await authorize(context, 'assessment.monitor', { _id: SCHOOL, schoolId: SCHOOL }, { db });
    const published = await db
      .collection<Assessment>('assessments')
      .find({ schoolId: SCHOOL, currentPublicationId: { $exists: true } })
      .limit(1001)
      .toArray();
    if (published.length > 1000) conflict('Local aggregate limit1000.');
    const pubs = await db
      .collection<Publication>('assessmentPublications')
      .find({ schoolId: SCHOOL, _id: { $in: published.map((a) => a.currentPublicationId!) } })
      .toArray();
    const marks = pubs.flatMap((p) => p.marks);
    aggregate = {
      assessments: pubs.length,
      scored: marks.filter((m) => m.status === 'Scored').length,
      notRecorded: marks.filter((m) => m.status === 'NotRecorded').length,
      absent: marks.filter((m) => m.status === 'Absent').length,
      exempt: marks.filter((m) => m.status === 'Exempt').length,
      totalUnits: marks.reduce((n, m) => n + (m.status === 'Scored' ? (m.scoreUnits ?? 0) : 0), 0),
    };
  }
  return {
    mode: 'Office' as const,
    results: null,
    assessments,
    assignments,
    terms: terms.map((t) => ({
      id: t._id,
      name: t.data.name,
      yearId: t.data.kind === 'Term' ? t.data.yearId : '',
      start: t.data.kind === 'Term' ? t.data.start : '',
      end: t.data.kind === 'Term' ? t.data.end : '',
    })),
    schemes: schemes.map((s) => ({ id: s._id, name: s.name, version: s.version, bands: s.bands })),
    policy: await assessmentPolicy(db),
    aggregate,
  };
}
export async function resultSheet(context: Context, id: string, publicationId?: string) {
  const results = await studentResults(context, { history: 'true' }),
    rows = results.rows.filter(
      (r) => r.assessmentId === id && (!publicationId || r.publicationId === publicationId),
    );
  if (!rows.length) throw new AppError('NOT_FOUND', 404);
  const safe = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) ? "'" : '') + s.replaceAll('"', '""')}"`;
  return [
    'Assessment,Date,Publication,State,Obtained,Maximum,Percentage,Grade,Remark,Scheme',
    ...rows.map((r) =>
      [
        r.title,
        r.date,
        String(r.publicationNumber),
        r.status,
        r.scoreUnits === null ? '' : points(r.scoreUnits),
        points(r.maximumUnits),
        r.percentageBasisPoints === null ? '' : points(r.percentageBasisPoints),
        r.grade ?? '',
        r.remark,
        r.grading ? `${r.grading.name} v${r.grading.version} SYNTHETIC` : 'PolicyPending',
      ]
        .map(safe)
        .join(','),
    ),
  ].join('\r\n');
}
