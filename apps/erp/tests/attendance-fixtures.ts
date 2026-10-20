import 'server-only';
import { randomUUID } from 'node:crypto';
import { database } from '@/server/db';
import type { Context } from '@/server/identity/types';
import type { Occurrence } from '@/server/scheduling/schema';
import { createRecord } from '@/server/registry/service';
import { schedulingFixture } from './scheduling-fixtures';
import { makeIdentity, guardTestDatabase } from './fixtures';
export async function attendanceFixture(
  context: Context,
  existing?: Awaited<ReturnType<typeof schedulingFixture>>,
) {
  await guardTestDatabase();
  const f = existing ?? (await schedulingFixture(context)),
    db = await database();
  const lesson = await db
    .collection<Occurrence>('scheduleOccurrences')
    .findOne({ versionId: f.headId, assignmentId: f.assignmentB });
  if (!lesson) throw Error('Attendance lesson fixture missing');
  const studentA = await db
      .collection<{ _id: string; data: { code: string } }>('registryRecords')
      .findOne({ _id: f.studentA }),
    studentB = await db
      .collection<{ _id: string; data: { code: string } }>('registryRecords')
      .findOne({ _id: f.studentB });
  if (!studentA || !studentB) throw Error('Student fixture missing');
  const staff = await makeIdentity('Staff');
  const person = await createRecord(
    context,
    {
      data: {
        kind: 'Staff',
        code: `DEMO-STAFF-${f.prefix}`,
        name: 'Synthetic Attendance Staff',
        source: 'SyntheticLocal',
        userId: staff.id,
        jobTitle: 'Synthetic local employee',
      },
      reason: 'Synthetic staff attendance fixture',
    },
    randomUUID(),
  );
  return {
    ...f,
    lessonId: lesson._id,
    attendanceTeacher: f.teacherBLogin,
    studentACode: studentA.data.code,
    studentBCode: studentB.data.code,
    staffLogin: staff,
    staffId: person.id,
  };
}
