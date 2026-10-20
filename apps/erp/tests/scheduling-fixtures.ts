import 'server-only';
import { randomUUID } from 'node:crypto';
import { database } from '@/server/db';
import { SCHOOL, type Context } from '@/server/identity/types';
import { createRecord, allocate } from '@/server/registry/service';
import {
  saveSetting,
  bindAssignment,
  createDraft,
  publishDraft,
} from '@/server/scheduling/service';
import type { Setting, SettingInput, LessonSlot, Timetable } from '@/server/scheduling/schema';
import { guardTestDatabase, makeIdentity } from './fixtures';
import { academicFixture } from './registry-fixtures';
export async function schedulingFixture(
  context: Context,
  existing?: Awaited<ReturnType<typeof academicFixture>>,
) {
  await guardTestDatabase();
  const f = existing ?? (await academicFixture(context)),
    db = await database(),
    prefix = f.prefix;
  async function resource(d: SettingInput) {
    return saveSetting(context, { data: d, reason: 'Synthetic scheduling fixture' }, randomUUID());
  }
  const base = (suffix: string) => ({
    code: `DEMO-${prefix}-${suffix}`,
    name: `Synthetic ${suffix} ${prefix}`,
    source: 'SyntheticLocal' as const,
  });
  async function period(n: number, start: number, end: number) {
    const p = await db.collection<Setting>('scheduleSettings').findOne({
      schoolId: SCHOOL,
      active: true,
      'data.kind': 'Period',
      'data.yearId': f.yearId,
      'data.startMinute': start,
      'data.endMinute': end,
    });
    return p
      ? { id: p._id, version: p.version }
      : resource({
          ...base(`PERIOD-${n}`),
          kind: 'Period',
          yearId: f.yearId,
          startMinute: start,
          endMinute: end,
        });
  }
  const p1 = await period(1, 480, 540),
    p2 = await period(2, 540, 600),
    room = await resource({ ...base('ROOM'), kind: 'Room' });
  async function calendar(date: string, status: 'TeachingDay' | 'Holiday') {
    const old = await db.collection<Setting>('scheduleSettings').findOne({
      schoolId: SCHOOL,
      'data.kind': 'SchoolDayCalendar',
      'data.yearId': f.yearId,
      'data.date': date,
    });
    return old
      ? { id: old._id, version: old.version }
      : resource({
          code: `DEMO-CALENDAR-${date}`,
          name: `Synthetic Day ${date}`,
          source: 'SyntheticLocal',
          kind: 'SchoolDayCalendar',
          yearId: f.yearId,
          date,
          status,
        });
  }
  await calendar('2026-10-19', 'TeachingDay');
  await calendar('2026-10-20', 'Holiday');
  await calendar('2026-10-26', 'TeachingDay');
  async function eligibility(
    teacherId: string,
    suffix: string,
    end = '2027-01-01',
    subjectId = f.subjectId,
  ) {
    return resource({
      ...base(`ELIG-${suffix}`),
      kind: 'TeacherEligibility',
      teacherId,
      subjectId,
      start: '2026-01-01',
      end,
      verified: true,
    });
  }
  const ea = await eligibility(f.teacherId, 'A');
  await bindAssignment(
    context,
    {
      allocationId: f.allocationId,
      eligibilityId: ea.id,
      expectedVersion: 1,
      reason: 'Verify synthetic assignment A',
    },
    randomUUID(),
  );
  async function teacher(suffix: string, eligibleSubjectIds = [f.subjectId]) {
    const user = await makeIdentity('Teacher');
    const r = await createRecord(
      context,
      {
        data: {
          ...base(`TEACHER-${suffix}`),
          kind: 'Teacher',
          userId: user.id,
          eligibleSubjectIds,
          eligibilityVerified: true,
        },
        reason: 'Explicit synthetic teacher qualification',
      },
      randomUUID(),
    );
    return { recordId: r.id, user };
  }
  const b = await teacher('B', [f.subjectId, f.subjectB]),
    eb = await eligibility(b.recordId, 'B'),
    ab = await allocate(
      context,
      {
        teacherId: b.recordId,
        offeringId: f.offeringB,
        start: '2026-01-01',
        end: '2027-01-01',
        reason: 'Synthetic section B allocation',
      },
      randomUUID(),
    );
  await bindAssignment(
    context,
    {
      allocationId: ab.id,
      eligibilityId: eb.id,
      expectedVersion: 1,
      reason: 'Verify synthetic assignment B',
    },
    randomUUID(),
  );
  const sameOffering = await createRecord(
    context,
    {
      data: {
        ...base('SAME-SECTION-OFFER'),
        kind: 'ClassSubjectOffering',
        sectionId: f.sectionA,
        subjectId: f.subjectB,
        start: '2026-01-01',
        end: '2027-01-01',
      },
      reason: 'Synthetic section collision fixture',
    },
    randomUUID(),
  );
  const sameEligibility = await eligibility(b.recordId, 'SAME-SECTION', '2027-01-01', f.subjectB);
  const sameAssignment = await allocate(
    context,
    {
      teacherId: b.recordId,
      offeringId: sameOffering.id,
      start: '2026-01-01',
      end: '2027-01-01',
      reason: 'Synthetic different-subject allocation',
    },
    randomUUID(),
  );
  await bindAssignment(
    context,
    {
      allocationId: sameAssignment.id,
      eligibilityId: sameEligibility.id,
      expectedVersion: 1,
      reason: 'Verify synthetic section collision fixture',
    },
    randomUUID(),
  );
  const free = await teacher('FREE'),
    absent = await teacher('ABSENT'),
    unavailable = await teacher('UNAVAILABLE'),
    unknown = await teacher('UNKNOWN'),
    dated = await teacher('DATED');
  for (const [t, s] of [
    [free, 'FREE'],
    [absent, 'ABSENT'],
    [unavailable, 'UNAVAILABLE'],
    [unknown, 'UNKNOWN'],
  ] as const)
    await eligibility(t.recordId, s);
  await eligibility(dated.recordId, 'DATED', '2026-10-20');
  async function availability(
    teacherId: string,
    suffix: string,
    status: 'Available' | 'Absent' | 'Unavailable',
    date = '2026-10-19',
  ) {
    return resource({
      ...base(`AVAIL-${suffix}`),
      kind: 'TeacherDayAvailability',
      teacherId,
      date,
      startMinute: 480,
      endMinute: 660,
      status,
    });
  }
  for (const [t, s] of [
    [free, 'FREE'],
    [absent, 'ABSENT'],
    [unavailable, 'UNAVAILABLE'],
    [dated, 'DATED'],
  ] as const)
    await availability(t.recordId, s, 'Available');
  await availability(absent.recordId, 'ABSENT-BLOCK', 'Absent');
  await availability(unavailable.recordId, 'UNAVAIL-BLOCK', 'Unavailable');
  await availability(dated.recordId, 'DATED-NEXT', 'Available', '2026-10-26');
  const slots: LessonSlot[] = [
    {
      slotId: randomUUID(),
      assignmentId: f.allocationId,
      date: '2026-10-19',
      periodId: p1.id,
      roomId: room.id,
    },
    {
      slotId: randomUUID(),
      assignmentId: ab.id,
      date: '2026-10-19',
      periodId: p2.id,
      roomId: room.id,
    },
  ];
  const old = await db.collection<Timetable>('timetableVersions').findOne({
    schoolId: SCHOOL,
    yearId: f.yearId,
    state: 'Published',
    start: '2026-10-19',
    end: '2026-10-26',
  });
  const draft = await createDraft(
    context,
    {
      yearId: f.yearId,
      name: `Synthetic Base Timetable ${prefix}`,
      start: '2026-10-19',
      end: '2026-10-26',
      slots,
      ...(old ? { basedOn: old._id } : {}),
      reason: 'Synthetic base publication',
    },
    randomUUID(),
  );
  const head = await publishDraft(
    context,
    draft.id,
    { expectedVersion: 1, reason: 'Publish verified synthetic base lessons' },
    randomUUID(),
  );
  return {
    ...f,
    period1: p1.id,
    period2: p2.id,
    roomId: room.id,
    eligibilityA: ea.id,
    assignmentB: ab.id,
    assignmentSameSection: sameAssignment.id,
    teacherB: b.recordId,
    teacherBLogin: b.user,
    free: free.recordId,
    absent: absent.recordId,
    unavailable: unavailable.recordId,
    unknown: unknown.recordId,
    dated: dated.recordId,
    slots,
    headId: head.id,
  };
}
