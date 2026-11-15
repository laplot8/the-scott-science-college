import 'server-only';
import { randomUUID } from 'node:crypto';
import { database } from '@/server/db';
import type { Context, User } from '@/server/identity/types';
import type { RegistryRecord } from '@/server/registry/schema';
import type { Occurrence } from '@/server/scheduling/schema';
import { attendanceFixture } from './attendance-fixtures';
import { updatePolicy, recordEmployee, verifyEmployee } from '@/server/attendance/service';
import { guardTestDatabase } from './fixtures';
const payrollPeriod = {
  start: '2026-09-01',
  end: '2026-10-01',
  workDate: '2026-09-30',
};

export async function payrollFixture(
  admin: Context,
  clerk: Context,
  existing?: Awaited<ReturnType<typeof attendanceFixture>>,
) {
  await guardTestDatabase();
  const f = existing ?? (await attendanceFixture(admin)),
    db = await database(),
    reason = 'Synthetic payroll verified source fixture';
  await updatePolicy(
    admin,
    { mode: 'Period', initialBackdateDays: 30, correctionDays: 90, futureLeaveDays: 90, reason },
    randomUUID(),
  );
  async function attendance(personId: string, date: string, status: 'Present' | 'Absent') {
    const row = await recordEmployee(clerk, { personId, date, status, reason }, randomUUID());
    await verifyEmployee(
      admin,
      row.id,
      { expectedVersion: 1, decision: 'Approved', reason },
      randomUUID(),
    );
    return row.id;
  }
  const staffAttendanceId = await attendance(f.staffId, payrollPeriod.workDate, 'Present'),
    absenceId = await attendance(f.teacherId, '2026-10-19', 'Absent');
  await attendance(f.free, '2026-10-19', 'Present');
  const occurrence = await db
    .collection<Occurrence>('scheduleOccurrences')
    .findOne({ versionId: f.headId, teacherId: f.teacherId });
  if (!occurrence) throw Error('PAYROLL_LESSON_FIXTURE_MISSING');
  const person = await db.collection<RegistryRecord>('registryRecords').findOne({ _id: f.free });
  if (!person || person.data.kind !== 'Teacher') throw Error('PAYROLL_FREE_TEACHER_MISSING');
  const user = await db.collection<User>('users').findOne({ _id: person.data.userId });
  if (!user) throw Error('PAYROLL_FREE_ACCOUNT_MISSING');
  return {
    ...f,
    payrollPeriod,
    staffAttendanceId,
    absenceId,
    replacementLessonId: occurrence._id,
    freeLogin: { id: user._id, email: user.email, password: f.teacherBLogin.password },
  };
}
