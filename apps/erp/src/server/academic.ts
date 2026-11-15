import 'server-only';
import { AppError } from './http';
import { actor, idSchema } from './identity/policy';
import {
  SCHOOL,
  type Context,
  type Resource,
  type User,
  type RoleAssignment,
} from './identity/types';
import { reference, type Store, type Tx } from './registry/store';
import { contains, type Enrollment, type RegistryRecord } from './registry/schema';
import type { Occurrence, Timetable, TeachingAssignment, Setting } from './scheduling/schema';
export async function liveLesson(db: Store, id: string, tx?: Tx, historical = false) {
  idSchema.parse(id);
  const o = await db
    .collection<Occurrence>('scheduleOccurrences')
    .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
  if (!o) throw new AppError('NOT_FOUND', 404);
  if (
    !historical &&
    !(await db
      .collection<Timetable>('timetableVersions')
      .findOne({ _id: o.versionId, schoolId: SCHOOL, state: 'Published' }, { session: tx }))
  )
    throw new AppError('STALE_LESSON', 409, 'The timetable changed. Reload current lessons.');
  const a = await db
    .collection<TeachingAssignment>('scopeAssignments')
    .findOne({ _id: o.assignmentId, schoolId: SCHOOL, revoked: false }, { session: tx });
  if (!a || a.userId !== o.teacherUserId || !contains(a.validFrom, a.validUntil, o.date))
    throw new AppError('ASSIGNMENT_REVOKED', 403);
  const year = await reference(db, o.yearId, 'AcademicYear', tx),
    teacher = await reference(db, o.teacherId, 'Teacher', tx),
    offering = await reference(db, a.offeringId, 'ClassSubjectOffering', tx);
  if (
    year.data.kind !== 'AcademicYear' ||
    year.data.state !== 'Active' ||
    !contains(year.data.start, year.data.end, o.date) ||
    teacher.data.kind !== 'Teacher' ||
    !teacher.data.eligibilityVerified ||
    !teacher.data.eligibleSubjectIds.includes(o.subjectId) ||
    teacher.data.userId !== a.userId ||
    offering.data.kind !== 'ClassSubjectOffering' ||
    !contains(offering.data.start, offering.data.end, o.date) ||
    offering.data.sectionId !== o.sectionId ||
    offering.data.subjectId !== o.subjectId
  )
    throw new AppError('ACADEMIC_CONTEXT_CHANGED', 409);
  const evidence = await db
    .collection<Setting>('scheduleSettings')
    .findOne({ _id: a.eligibilityId, schoolId: SCHOOL, active: true }, { session: tx });
  if (
    evidence?.data.kind !== 'TeacherEligibility' ||
    !evidence.data.verified ||
    evidence.data.teacherId !== o.teacherId ||
    evidence.data.subjectId !== o.subjectId ||
    !contains(evidence.data.start, evidence.data.end, o.date)
  )
    throw new AppError('ELIGIBILITY_CHANGED', 409);
  const day = await db.collection<Setting>('scheduleSettings').findOne(
    {
      schoolId: SCHOOL,
      active: true,
      'data.kind': 'SchoolDayCalendar',
      'data.yearId': o.yearId,
      'data.date': o.date,
    },
    { session: tx },
  );
  if (day?.data.kind !== 'SchoolDayCalendar' || day.data.status !== 'TeachingDay')
    throw new AppError('TEACHING_DAY_REQUIRED', 409);
  const user = await db
      .collection<User>('users')
      .findOne({ _id: o.teacherUserId, schoolId: SCHOOL, enabled: true }, { session: tx }),
    role = await db.collection<RoleAssignment>('roleAssignments').findOne(
      {
        schoolId: SCHOOL,
        userId: o.teacherUserId,
        roleId: 'Teacher',
        enabled: true,
        validFrom: { $lte: new Date() },
        validUntil: { $gt: new Date() },
      },
      { session: tx },
    );
  if (!user || !role) throw new AppError('TEACHER_INACTIVE', 409);
  if (tx) {
    const fenced = await db
      .collection<User>('users')
      .updateOne(
        { _id: user._id, authorizationVersion: user.authorizationVersion, enabled: true },
        { $inc: { fence: 1 } },
        { session: tx },
      );
    if (!fenced.modifiedCount) throw new AppError('AUTHORIZATION_CHANGED', 409);
  }
  return {
    o,
    a,
    resource: {
      _id: o._id,
      schoolId: SCHOOL,
      ownerId: o.teacherUserId,
      sectionId: o.sectionId,
      subjectId: o.subjectId,
      effectiveDate: o.date,
    } satisfies Resource,
  };
}
export async function ownPerson(db: Store, context: Context, tx?: Tx) {
  const a = await actor(context, db, tx);
  const allowed = a.assignments
    .map((r) => r.roleId)
    .filter((r) => ['Student', 'Teacher', 'Staff'].includes(r));
  const rows = await db
    .collection<RegistryRecord>('registryRecords')
    .find(
      { schoolId: SCHOOL, active: true, 'data.userId': a.user._id, 'data.kind': { $in: allowed } },
      { session: tx },
    )
    .toArray();
  return { actor: a, rows };
}
export async function enrolled(
  db: Store,
  studentId: string,
  sectionId: string,
  date: string,
  tx?: Tx,
) {
  return db
    .collection<Enrollment>('enrollments')
    .findOne(
      { schoolId: SCHOOL, studentId, sectionId, start: { $lte: date }, end: { $gt: date } },
      { session: tx },
    );
}
