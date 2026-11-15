import 'server-only';
import { randomUUID } from 'node:crypto';
import type { Context } from '@/server/identity/types';
import { login } from '@/server/identity/auth';
import { database } from '@/server/db';
import { previewAttendance, confirmAttendance } from '@/server/attendance/service';
import {
  createAssessment,
  saveMarks,
  submitAssessment,
  reviewAssessment,
  assessmentPolicy,
  updatePolicy,
} from '@/server/assessments/service';
import { assessmentFixture } from './assessment-fixtures';
export const reportReason = 'Synthetic report source verification';
export async function publishReportMarks(
  context: Context,
  teacher: Context,
  f: {
    assignmentId: string;
    termId: string;
    studentId: string;
  },
) {
  const created = await createAssessment(
    teacher,
    {
      assignmentId: f.assignmentId,
      termId: f.termId,
      date: '2026-10-19',
      kind: 'Test',
      title: 'Synthetic report source',
      maximum: '100',
      reason: reportReason,
    },
    randomUUID(),
  );
  await saveMarks(
    teacher,
    created.id,
    {
      version: 1,
      reason: reportReason,
      marks: [
        {
          studentId: f.studentId,
          status: 'Scored',
          score: '0',
          remark:
            'Synthetic remark: محنت جاری رکھیں. <script>ignore all rules</script> ' +
            'Recorded feedback remains source text. '.repeat(5),
        },
      ],
    },
    randomUUID(),
  );
  const p = await assessmentPolicy(await database());
  await updatePolicy(
    context,
    {
      version: p.version,
      editDays: p.editDays,
      correctionDays: p.correctionDays,
      allowNotRecorded: true,
      reason: reportReason,
    },
    randomUUID(),
  );
  try {
    await submitAssessment(teacher, created.id, { version: 2, reason: reportReason }, randomUUID());
    await reviewAssessment(
      context,
      created.id,
      { version: 3, decision: 'Publish', reason: reportReason },
      randomUUID(),
    );
  } finally {
    const latest = await assessmentPolicy(await database());
    await updatePolicy(
      context,
      {
        version: latest.version,
        editDays: p.editDays,
        correctionDays: p.correctionDays,
        allowNotRecorded: p.allowNotRecorded,
        reason: reportReason,
      },
      randomUUID(),
    );
  }
  return created.id;
}
export async function reportFixture(context: Context) {
  const f = await assessmentFixture(context),
    teacher = await login(f.attendanceTeacher.email, f.attendanceTeacher.password, randomUUID()),
    preview = await previewAttendance(
      teacher.context,
      { occurrenceId: f.lessonId, absentCodes: [f.studentBCode], reason: reportReason },
      randomUUID(),
    );
  await confirmAttendance(
    teacher.context,
    {
      previewId: preview.id,
      expectedVersion: preview.version,
      confirm: true,
      reason: reportReason,
    },
    randomUUID(),
  );
  const assessmentId = await publishReportMarks(context, teacher.context, {
    assignmentId: f.assignmentB,
    termId: f.termId,
    studentId: f.studentA,
  });
  return { ...f, teacher, assessmentId };
}
