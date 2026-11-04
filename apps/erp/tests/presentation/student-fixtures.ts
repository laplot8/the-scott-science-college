// Synthetic component DTOs only: no database seeding or ERP authorization.
import { simpleAccount, simpleOverview } from './simple-fixtures';
import { teachingLearning, teachingWeek, teacherReviewDay } from './teacher-fixtures';
import type { studentResults, assessmentView } from '@/server/assessments/service';
export const studentDay = teacherReviewDay;
export const studentProfileId = '00000000-0000-4000-8000-000000000020';
export function studentAccount() {
  return { ...simpleAccount('Student'), id: '00000000-0000-4000-8000-000000000021' };
}
export function studentWeek(start = studentDay) {
  const week = teachingWeek(start);
  for (const row of week.rows) {
    row.sectionId = week.rows[0].sectionId;
    row.sectionName = 'Synthetic Science Group A';
  }
  return week;
}
export function studentLearning(state: 'none' | 'Draft' | 'Reviewed' = 'none') {
  const data = teachingLearning();
  data.studentId = studentProfileId;
  data.lessons = [];
  for (const item of data.items) {
    item.state = 'Published';
    item.teacherUserId = '00000000-0000-4000-8000-000000000022';
  }
  const assignment = data.items.find((item) => item.kind === 'Assignment')!;
  data.widgets.today = 2;
  data.widgets.deadlines = [
    { id: assignment._id, title: assignment.title, dueAt: assignment.dueAt! },
  ];
  data.submissions =
    state === 'none'
      ? []
      : [
          {
            _id: '00000000-0000-4000-8000-000000000023',
            schoolId: 'synthetic-component-only',
            version: state === 'Draft' ? 1 : 2,
            itemId: assignment._id,
            studentId: studentProfileId,
            ownerId: studentAccount().id,
            studentCode: 'SYNTHETIC-STUDENT-ONLY',
            text: 'Synthetic student answer for component review only.',
            state,
            attempt: 1,
            submittedAt: undefined,
            firstSubmittedAt: undefined,
            reviewedAt: undefined,
            ...(state === 'Reviewed'
              ? {
                  submittedAt: '2026-10-28T04:00:00.000Z',
                  firstSubmittedAt: '2026-10-28T04:00:00.000Z',
                  late: false,
                  feedback: 'Synthetic feedback: explain the second step.',
                  reviewedAt: '2026-10-28T05:00:00.000Z',
                  reviewedBy: 'synthetic-teacher-only',
                }
              : {}),
            updatedAt: '2026-10-28T05:00:00.000Z',
          },
        ];
  data.files = [
    {
      _id: '00000000-0000-4000-8000-000000000030',
      parentId: assignment._id,
      parentKind: 'Item',
      version: 1,
      name: 'Synthetic assignment notes.txt',
      mime: 'text/plain',
      bytes: 32,
      state: 'Clean',
      scan: 'Passed',
    },
    ...(state === 'Draft'
      ? [
          {
            _id: '00000000-0000-4000-8000-000000000031',
            parentId: data.submissions[0]._id,
            parentKind: 'Submission' as const,
            version: 1,
            name: 'Synthetic draft attachment.txt',
            mime: 'text/plain',
            bytes: 32,
            state: 'Quarantined' as const,
            scan: 'Pending' as const,
          },
        ]
      : []),
  ];
  return data;
}
export function studentResultsFixture(): Awaited<ReturnType<typeof studentResults>> {
  return {
    rows: (['Scored', 'NotRecorded', 'Absent', 'Exempt'] as const).map((status, index) => ({
      assessmentId: `00000000-0000-4000-8000-00000000004${index}`,
      publicationId: `00000000-0000-4000-8000-00000000005${index}`,
      publicationNumber: 1,
      title:
        status === 'Scored' ? 'Synthetic zero-score assessment' : `Synthetic ${status} assessment`,
      kind: 'Test',
      date: studentDay,
      subjectId: `00000000-0000-4000-8000-00000000006${index}`,
      subjectName: `Synthetic subject ${index + 1}`,
      termName: 'Synthetic review term',
      termId: '00000000-0000-4000-8000-000000000070',
      status,
      scoreUnits: status === 'Scored' ? 0 : null,
      maximumUnits: 10000,
      remark: 'Synthetic remark; not a college result.',
      publishedAt: '2026-10-28T06:00:00.000Z',
      grading: null,
      percentageBasisPoints: null,
      grade: null,
    })),
    summary: {
      recorded: 1,
      notRecorded: 1,
      absent: 1,
      exempt: 1,
      totalUnits: 0,
      assessedMaximumUnits: 10000,
      complete: false,
      percentageBasisPoints: null,
      grade: null,
    },
  };
}
export function studentAssessment(): Awaited<ReturnType<typeof assessmentView>> {
  return {
    mode: 'Student',
    results: studentResultsFixture(),
    assessments: [],
    assignments: [],
    terms: [],
    schemes: [],
    policy: null,
    aggregate: null,
  };
}
export function studentDashboard() {
  const data = simpleOverview('Student');
  data.cards.push({
    label: 'Published result records',
    value: String(studentResultsFixture().rows.length),
    href: '/assessments',
    basis: 'Synthetic own publications; no real college result.',
  });
  return data;
}
