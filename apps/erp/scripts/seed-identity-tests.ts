import dotenv from 'dotenv';
import { randomUUID, createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { vi } from 'vitest';
import * as policy from '../src/server/identity/policy';
dotenv.config({ path: '.env.e2e.local', quiet: true, override: true });
const { config } = await import('../src/server/config');
const { database, connection } = await import('../src/server/db');
const { makeIdentity, protectedFile, scopeFor, signedIdentity } = await import('../tests/fixtures');
const { academicFixture } = await import('../tests/registry-fixtures');
const { schedulingFixture } = await import('../tests/scheduling-fixtures');
const { attendanceFixture } = await import('../tests/attendance-fixtures');
const { browserLearningFixture } = await import('../tests/browser-learning-fixture');
const { assessmentFixture } = await import('../tests/assessment-fixtures');
const { payrollFixture } = await import('../tests/payroll-fixtures');
const { makeFinanceOwner } = await import('../tests/finance-owner-fixture');
try {
  if (config().ERP_MODE !== 'LOCAL_TEST' || config().ERP_DATABASE_NAME !== 'scott_erp_test_e2e')
    throw new Error('E2E_ONLY');
  const db = await database();
  // Repeat-safe even after interrupted runs; this exact isolated test DB guard is above.
  // Retain all domain, financial, thread, file and audit history. Demo identities are untouched.
  await db
    .collection('users')
    .updateMany(
      { schoolId: 'scott-local-demo', enabled: true },
      { $set: { enabled: false }, $inc: { authorizationVersion: 1, fence: 1 } },
    );
  await db.collection('rateLimits').deleteMany({});
  const a = await makeIdentity('Student'),
    b = await makeIdentity('Student'),
    teacher = await makeIdentity('Teacher'),
    clerk = await makeIdentity('Clerk', { mfa: true }),
    principal = await makeIdentity('Principal'),
    limited = await makeIdentity('Principal', { mfa: true, actions: ['profile.read'] }),
    staff = await makeIdentity('Staff');
  await scopeFor(teacher.id);
  const own = await protectedFile(a.id),
    other = await protectedFile(b.id),
    assigned = await protectedFile(randomUUID(), {
      sectionId: 'section-a',
      subjectId: 'subject-a',
    }),
    wrongSubject = await protectedFile(randomUUID(), {
      sectionId: 'section-a',
      subjectId: 'subject-b',
    }),
    wrongClass = await protectedFile(randomUUID(), {
      sectionId: 'section-b',
      subjectId: 'subject-a',
    });
  const output = resolve('../../.local/erp/e2e-fixtures.json');
  const registryAdmin = await signedIdentity('Principal'),
    registryA = await makeIdentity('Student'),
    registryB = await makeIdentity('Student'),
    registryTeacher = await makeIdentity('Teacher');
  const registry = await academicFixture(registryAdmin.context, {
    a: registryA.id,
    b: registryB.id,
    teacher: registryTeacher.id,
  });
  const browserAdmin = await makeIdentity('Principal', { mfa: true }),
    previewAdmin = await makeIdentity('Principal', { mfa: true });
  const scheduling = await schedulingFixture(registryAdmin.context, registry);
  const attendance = await attendanceFixture(registryAdmin.context, scheduling);
  const assessments = await assessmentFixture(registryAdmin.context, attendance),
    assessmentReviewer = await makeIdentity('Principal', { mfa: true }),
    correctionReviewer = await makeIdentity('Principal', { mfa: true });
  const learningOutsider = await makeIdentity('Student');
  const noticeReviewer = await makeIdentity('Principal', { mfa: true }),
    supportClerk = await makeIdentity('Clerk', { mfa: true }),
    supportAdmin = await makeIdentity('Principal', { mfa: true });
  const feeClerk = await makeIdentity('Clerk', { mfa: true }),
    feeReviewer = await makeFinanceOwner(['finance.approve']);
  const payrollOperator = await signedIdentity('Clerk');
  const payrollSources = await (async () => {
    // Use the civil day of the historical payroll scenario only while creating its
    // attendance rows. Sessions, MFA, and all requests to the built app use live time.
    const civilDay = vi.spyOn(policy, 'localDate').mockReturnValue('2026-10-20');
    try {
      return await payrollFixture(registryAdmin.context, payrollOperator.context, attendance);
    } finally {
      civilDay.mockRestore();
    }
  })();
  const payrollOutsider = await makeIdentity('Student');
  const payrollClerk = await makeIdentity('Clerk', { mfa: true }),
    payrollReviewer = await makeFinanceOwner(['payroll.review']),
    replacementAssigner = await makeIdentity('Principal', { mfa: true }),
    replacementVerifier = await makeIdentity('Principal', { mfa: true }),
    expenseClerk = await makeIdentity('Clerk', { mfa: true }),
    expenseReviewer = await makeFinanceOwner(['expense.review', 'finance.summary']);
  const { createRecord, enroll } = await import('../src/server/registry/service');
  // One published school timetable per interval: reuse its other assigned lesson.
  // A separate one-day roster leaves the historical June/July registry assertions intact.
  const actionStudent = await makeIdentity('Student');
  const actionPerson = await createRecord(
    registryAdmin.context,
    {
      data: {
        kind: 'Student',
        code: `DEMO-ACT-${registry.prefix}`,
        name: 'Synthetic Action Attendance Student',
        source: 'SyntheticLocal',
        userId: actionStudent.id,
      },
      reason: 'Synthetic guarded-action roster isolation',
    },
    randomUUID(),
  );
  await enroll(
    registryAdmin.context,
    {
      studentId: actionPerson.id,
      sectionId: registry.sectionA,
      start: '2026-10-19',
      end: '2026-10-20',
      reason: 'Synthetic one-day isolated action roster',
    },
    randomUUID(),
  );
  const actionLesson = await db
    .collection<{ _id: string }>('scheduleOccurrences')
    .findOne({ versionId: scheduling.headId, assignmentId: registry.allocationId });
  if (!actionLesson) throw Error('ACTION_LESSON_MISSING');
  const actionSources = {
    lessonId: actionLesson._id,
    studentBCode: `DEMO-ACT-${registry.prefix}`,
    teacher: registryTeacher,
    staffLogin: attendance.staffLogin,
    staffId: attendance.staffId,
  };
  await createRecord(
    registryAdmin.context,
    {
      data: {
        kind: 'Student',
        source: 'SyntheticLocal',
        code: `DEMO-LEARNING-${attendance.prefix}`,
        name: 'Synthetic Learning Unenrolled Student',
        userId: learningOutsider.id,
      },
      reason: 'Synthetic isolated learning permission fixture',
    },
    randomUUID(),
  );
  const attendanceReviewer = await makeIdentity('Principal', { mfa: true }),
    attendanceClerk = await makeIdentity('Clerk', { mfa: true });
  const scheduler = await makeIdentity('Principal', { mfa: true }),
    settingsAdmin = await makeIdentity('Principal', { mfa: true }),
    candidateAdmin = await makeIdentity('Principal', { mfa: true }),
    scheduleClerk = await makeIdentity('Clerk', { mfa: true });
  await mkdir(resolve(output, '..'), { recursive: true });
  const dashboard = {
    Student: await makeIdentity('Student'),
    Teacher: await makeIdentity('Teacher'),
    Clerk: await makeIdentity('Clerk', { mfa: true }),
    Principal: await makeIdentity('Principal', { mfa: true }),
    Staff: await makeIdentity('Staff'),
  };
  const uiux = {
    principal: await makeIdentity('Principal', { mfa: true }),
    admin: await makeIdentity('Principal', { mfa: true }),
    clerk: await makeIdentity('Clerk', { mfa: true }),
  };
  const assistant = {
    student: await makeIdentity('Student'),
    teacher: attendance.attendanceTeacher,
    clerk: await makeIdentity('Clerk', { mfa: true }),
    principal: await makeIdentity('Principal', { mfa: true }),
    staff: await makeIdentity('Staff'),
    sectionId: registry.sectionB,
    subjectId: registry.subjectId,
    unassignedSectionId: registry.sectionA,
  };
  const assistantProfile = await createRecord(
    registryAdmin.context,
    {
      data: {
        kind: 'Student',
        code: `DEMO-AI-${registry.prefix}`,
        name: 'Synthetic Assistant Student',
        source: 'SyntheticLocal',
        userId: assistant.student.id,
      },
      reason: 'Synthetic private assistant browser fixture',
    },
    randomUUID(),
  );
  // Reuse the one published timetable and an isolated one-day Class A roster.
  // This preserves historical registry assertions and the Class B module fixtures.
  await enroll(
    registryAdmin.context,
    {
      studentId: assistantProfile.id,
      sectionId: registry.sectionA,
      start: '2026-10-19',
      end: '2026-10-20',
      reason: 'Synthetic report browser enrollment',
    },
    randomUUID(),
  );
  const { login: reportLogin } = await import('../src/server/identity/auth'),
    { publishReportMarks } = await import('../tests/report-fixtures'),
    reportTeacherSession = await reportLogin(
      registryTeacher.email,
      registryTeacher.password,
      randomUUID(),
    );
  await publishReportMarks(registryAdmin.context, reportTeacherSession.context, {
    assignmentId: registry.allocationId,
    termId: assessments.termId,
    studentId: assistantProfile.id,
  });
  const reportSources = {
    teacher: registryTeacher,
    reviewer: await makeIdentity('Principal', { mfa: true }),
    clerk: await makeIdentity('Clerk', { mfa: true }),
    student: assistant.student,
    peer: learningOutsider,
    studentId: assistantProfile.id,
    sectionId: registry.sectionA,
    subjectId: registry.subjectId,
    prefix: registry.prefix,
  };
  const learning = await browserLearningFixture(registryAdmin.context, attendance);
  await writeFile(
    output,
    JSON.stringify({
      a,
      actions: actionSources,
      reports: reportSources,
      dashboard,
      uiux,
      assistant: { ...assistant, studentId: assistantProfile.id },
      b,
      teacher,
      clerk,
      principal,
      limited,
      staff,
      payroll: {
        ...payrollSources,
        clerk: payrollClerk,
        reviewer: payrollReviewer,
        assigner: replacementAssigner,
        verifier: replacementVerifier,
        expenseClerk,
        expenseReviewer,
        other: payrollOutsider,
      },
      fees: {
        clerk: feeClerk,
        reviewer: feeReviewer,
        student: registryA,
        other: registryB,
        studentId: registry.studentA,
        prefix: registry.prefix,
      },
      attendance: {
        ...attendance,
        studentLogin: registryB,
        otherStudentLogin: registryA,
        reviewer: attendanceReviewer,
        clerk: attendanceClerk,
      },
      learning: { ...learning, outsider: learningOutsider },
      communications: {
        ...attendance,
        studentLogin: registryA,
        otherStudentLogin: registryB,
        outsider: learningOutsider,
        reviewer: noticeReviewer,
        clerk: supportClerk,
        admin: supportAdmin,
      },
      assessments: {
        ...assessments,
        reviewer: assessmentReviewer,
        correctionReviewer,
        studentLogin: registryA,
        otherStudentLogin: registryB,
      },
      scheduling: {
        ...scheduling,
        admin: scheduler,
        settingsAdmin,
        candidateAdmin,
        clerk: scheduleClerk,
        studentLogin: registryA,
        teacherLogin: registryTeacher,
      },
      registry: {
        ...registry,
        admin: browserAdmin,
        previewAdmin,
        studentLogin: registryA,
        teacherLogin: registryTeacher,
      },
      files: {
        own: own._id,
        other: other._id,
        assigned: assigned._id,
        wrongSubject: wrongSubject._id,
        wrongClass: wrongClass._id,
      },
    }),
    { mode: 0o600 },
  );
  // Authenticated fixture construction is a separate batch from browser acceptance.
  // Start browser tests with their own global window; per-account lockouts/limits remain.
  // The exact LOCAL_TEST/e2e database guard above excludes demo and website databases.
  const browserLoginWindow = createHash('sha256')
    .update(`login:global:${Math.floor(Date.now() / 900000)}`)
    .digest('hex');
  await db.collection<{ _id: string }>('rateLimits').deleteOne({ _id: browserLoginWindow });
  console.log('Isolated synthetic identity E2E fixtures prepared; no credentials printed.');
} finally {
  await (await connection()).close();
}
