import 'server-only';
import { randomUUID } from 'node:crypto';
import { database } from '@/server/db';
import { SCHOOL, type Context } from '@/server/identity/types';
import type { RegistryInput, RegistryRecord } from '@/server/registry/schema';
import {
  createRecord,
  updateRecord,
  enroll,
  allocate,
  transitionEnrollment,
} from '@/server/registry/service';
import { guardTestDatabase, makeIdentity } from './fixtures';
export async function academicFixture(
  context: Context,
  users?: { a: string; b: string; teacher: string },
) {
  await guardTestDatabase();
  const db = await database();
  const prefix = randomUUID().slice(0, 8).toUpperCase();
  async function create(data: RegistryInput) {
    return createRecord(context, { data, reason: 'Synthetic registry test fixture' }, randomUUID());
  }
  let year = await db.collection<RegistryRecord>('registryRecords').findOne({
    schoolId: SCHOOL,
    'data.kind': 'AcademicYear',
    'data.state': 'Active',
    active: true,
  });
  if (!year) {
    const y = await create({
      kind: 'AcademicYear',
      code: 'DEMO-TEST-YEAR',
      name: 'Synthetic Test Academic Year',
      source: 'SyntheticLocal',
      start: '2026-01-01',
      end: '2027-01-01',
      state: 'Draft',
    });
    await updateRecord(
      context,
      y.id,
      {
        data: {
          kind: 'AcademicYear',
          code: 'DEMO-TEST-YEAR',
          name: 'Synthetic Test Academic Year',
          source: 'SyntheticLocal',
          start: '2026-01-01',
          end: '2027-01-01',
          state: 'Active',
        },
        active: true,
        expectedVersion: 1,
        reason: 'Activate synthetic test year',
      },
      randomUUID(),
    );
    year = await db.collection<RegistryRecord>('registryRecords').findOne({ _id: y.id });
  }
  if (!year) throw new Error('YEAR_FIXTURE_FAILED');
  const base = (kind: RegistryInput['kind'], suffix: string) => ({
    kind,
    code: `DEMO-${prefix}-${suffix}`,
    name: `Synthetic ${suffix} ${prefix}`,
    source: 'SyntheticLocal' as const,
  });
  const program = await create({ ...base('Program', 'PROGRAM'), kind: 'Program' }),
    grade = await create({ ...base('Grade', 'GRADE'), kind: 'Grade', programId: program.id });
  const sectionA = await create({
      ...base('GradeSection', 'A'),
      kind: 'GradeSection',
      yearId: year._id,
      gradeId: grade.id,
    }),
    sectionB = await create({
      ...base('GradeSection', 'B'),
      kind: 'GradeSection',
      yearId: year._id,
      gradeId: grade.id,
    });
  const subject = await create({ ...base('Subject', 'SUBJECT'), kind: 'Subject' }),
    subjectB = await create({ ...base('Subject', 'OTHER'), kind: 'Subject' });
  const offeringA = await create({
      ...base('ClassSubjectOffering', 'OFFER-A'),
      kind: 'ClassSubjectOffering',
      sectionId: sectionA.id,
      subjectId: subject.id,
      start: '2026-01-01',
      end: '2027-01-01',
    }),
    offeringB = await create({
      ...base('ClassSubjectOffering', 'OFFER-B'),
      kind: 'ClassSubjectOffering',
      sectionId: sectionB.id,
      subjectId: subject.id,
      start: '2026-01-01',
      end: '2027-01-01',
    });
  const aUser = users?.a ?? (await makeIdentity('Student')).id,
    bUser = users?.b ?? (await makeIdentity('Student')).id,
    teacherUser = users?.teacher ?? (await makeIdentity('Teacher')).id;
  const studentA = await create({
      ...base('Student', 'STUDENT-A'),
      kind: 'Student',
      name: 'Synthetic Alex Example',
      userId: aUser,
    }),
    studentB = await create({
      ...base('Student', 'STUDENT-B'),
      kind: 'Student',
      name: 'Synthetic Alex Example',
      userId: bUser,
    });
  const teacher = await create({
    ...base('Teacher', 'TEACHER'),
    kind: 'Teacher',
    userId: teacherUser,
    eligibleSubjectIds: [subject.id],
    eligibilityVerified: true,
  });
  const enrollment = await enroll(
    context,
    {
      studentId: studentA.id,
      sectionId: sectionA.id,
      start: '2026-01-01',
      end: '2027-01-01',
      reason: 'Synthetic first membership',
    },
    randomUUID(),
  );
  await enroll(
    context,
    {
      studentId: studentB.id,
      sectionId: sectionB.id,
      start: '2026-01-01',
      end: '2027-01-01',
      reason: 'Synthetic second membership',
    },
    randomUUID(),
  );
  await transitionEnrollment(
    context,
    enrollment.id,
    {
      expectedVersion: 1,
      date: '2026-07-01',
      state: 'Transferred',
      sectionId: sectionB.id,
      reason: 'Synthetic dated transfer',
    },
    randomUUID(),
  );
  const allocation = await allocate(
    context,
    {
      teacherId: teacher.id,
      offeringId: offeringA.id,
      start: '2026-01-01',
      end: '2027-01-01',
      reason: 'Verified synthetic subject allocation',
    },
    randomUUID(),
  );
  return {
    prefix,
    yearId: year._id,
    programId: program.id,
    gradeId: grade.id,
    sectionA: sectionA.id,
    sectionB: sectionB.id,
    subjectId: subject.id,
    subjectB: subjectB.id,
    offeringA: offeringA.id,
    offeringB: offeringB.id,
    studentA: studentA.id,
    studentB: studentB.id,
    aUser,
    bUser,
    teacherUser,
    teacherId: teacher.id,
    allocationId: allocation.id,
    enrollmentId: enrollment.id,
  };
}
