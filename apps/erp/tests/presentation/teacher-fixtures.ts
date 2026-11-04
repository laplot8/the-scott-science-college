// Synthetic component fixtures only. Never seed a database or authorize a request.
import { syntheticAccount, syntheticOverview } from './fixtures';
import type { learningView } from '@/server/learning/service';
import type { schedule } from '@/server/scheduling/service';
export const teacherReviewDay = '2026-10-28';
export function teacherAccount() {
  const me = syntheticAccount('Teacher');
  me.actions.push('learning.write', 'attendance.take', 'notification.manage');
  return me;
}
export function teacherDashboard() {
  const d = syntheticOverview('Teacher');
  d.cards = [
    {
      label: 'Published lessons',
      value: '2',
      href: '/timetable',
      basis: 'Synthetic authorized source count within selected dates',
    },
    {
      label: 'Visible learning items',
      value: '2',
      href: '/learning',
      basis: 'Synthetic authorized source count within selected dates',
    },
    {
      label: 'Own pending leave',
      value: '0',
      href: '/attendance',
      basis: 'Synthetic overlapping requests; pending is not approved leave',
    },
  ];
  d.journeys = [
    {
      label: 'Timetable and allocations',
      href: '/timetable',
      action: 'schedule.read',
      roles: ['Teacher'],
    },
    {
      label: 'Diary, homework and submissions',
      href: '/learning',
      action: 'learning.read',
      roles: ['Teacher'],
    },
    {
      label: 'Attendance and leave',
      href: '/attendance',
      action: 'attendance.read',
      roles: ['Teacher'],
    },
    {
      label: 'Marks and published results',
      href: '/assessments',
      action: 'assessment.read',
      roles: ['Teacher'],
    },
  ];
  return d;
}
export function teachingWeek(start = teacherReviewDay): Awaited<ReturnType<typeof schedule>> {
  const next = new Date(`${start}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 7);
  return {
    start,
    end: next.toISOString().slice(0, 10),
    timezone: 'Asia/Karachi',
    rows: [0, 1].map((n) => ({
      _id: `00000000-0000-4000-8000-00000000000${n + 1}`,
      versionId: 'synthetic-version',
      slotId: `synthetic-slot-${n}`,
      yearId: 'synthetic-year',
      assignmentId: 'synthetic-assignment',
      teacherId: 'synthetic-teacher',
      sectionId: `synthetic-section-${n}`,
      subjectId: 'synthetic-subject',
      periodId: 'synthetic-period',
      date: start,
      startMinute: 480 + n * 90,
      endMinute: 540 + n * 90,
      timezone: 'Asia/Karachi',
      teacherName: 'Synthetic Morgan Example',
      sectionName: n ? 'Synthetic Science Group B' : 'Synthetic Science Group A',
      subjectName: n ? 'Synthetic quantitative reasoning' : 'Synthetic scientific inquiry',
      periodName: `Synthetic period ${n + 1}`,
      roomName: n ? undefined : 'Synthetic laboratory',
    })),
  };
}
export function teachingLearning(
  kind: 'Diary' | 'Assignment' | undefined = undefined,
): Awaited<ReturnType<typeof learningView>> {
  const week = teachingWeek(),
    stamp = `${teacherReviewDay}T03:00:00.000Z`;
  const items: Awaited<ReturnType<typeof learningView>>['items'] = (
    ['Diary', 'Assignment'] as const
  ).map((type, n) => ({
    _id: `00000000-0000-4000-8000-00000000001${n}`,
    schoolId: 'synthetic-component-only',
    version: 1,
    kind: type,
    occurrenceId: week.rows[0]._id,
    teacherUserId: teacherAccount().id,
    assignmentId: 'synthetic-assignment',
    offeringId: 'synthetic-offering',
    yearId: 'synthetic-year',
    sectionId: 'synthetic-section-0',
    subjectId: 'synthetic-subject',
    date: teacherReviewDay,
    title:
      type === 'Diary'
        ? 'Synthetic diary: observation and reflection'
        : 'Synthetic homework: explain your method',
    body: 'Synthetic component review content. Record observations, explain the method and check the reasoning. This is not college curriculum or published work.',
    publishAt: stamp,
    dueAt: type === 'Assignment' ? '2026-10-30T10:00:00.000Z' : undefined,
    state: type === 'Diary' ? 'Published' : 'Draft',
    createdAt: stamp,
    updatedAt: stamp,
    sectionName: week.rows[0].sectionName,
    subjectName: week.rows[0].subjectName,
  }));
  const shown = kind ? items.filter((i) => i.kind === kind) : items;
  return {
    diaryDate: teacherReviewDay,
    diaryGroups: [
      {
        date: teacherReviewDay,
        sectionName: week.rows[0].sectionName,
        subjectName: week.rows[0].subjectName,
        entries: items
          .filter((i) => i.kind === 'Diary')
          .map((i) => ({ id: i._id, kind: i.kind, title: i.title })),
      },
    ],
    items: shown,
    submissions: [],
    files: [],
    lessons: week.rows.map((o) => ({
      ...o,
      id: o._id,
      schoolId: 'synthetic-component-only',
      teacherUserId: teacherAccount().id,
      eligibilityId: 'synthetic-eligibility',
      eligibilityVersion: 1,
    })),
    policy: {
      _id: 'synthetic-policy',
      schoolId: 'synthetic-component-only',
      active: true,
      version: 1,
      syntheticOnly: true,
      editDays: 7,
      lateMode: 'Reject',
    },
    total: shown.length,
    page: 1,
    studentId: undefined,
    widgets: {
      today: 1,
      tomorrow: 0,
      deadlines: [
        {
          id: items[1]._id,
          title: 'Synthetic published homework deadline',
          dueAt: '2026-10-30T10:00:00.000Z',
        },
      ],
    },
    today: teacherReviewDay,
    tomorrow: '2026-10-29',
  };
}
