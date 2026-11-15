import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  AcademicOverview,
  AcademicWorkspaceFrame,
  academicAreas,
} from '@/components/academic-workspace-frame';
import { AttendanceSummary, attendanceSelection } from '@/components/attendance-overview';
import type { attendanceView } from '@/server/attendance/service';

type View = Awaited<ReturnType<typeof attendanceView>>;
const source = {
  lessons: [
    {
      id: 'lesson-a',
      date: '2026-11-04',
      section: 'A',
      subject: 'Science',
      teacher: 'Demo teacher',
    },
    {
      id: 'lesson-b',
      date: '2026-11-04',
      section: 'B',
      subject: 'Science',
      teacher: 'Demo teacher',
    },
  ],
  sessions: [
    { _id: 'session-a', date: '2026-11-04', occurrenceId: 'lesson-a', sectionId: 'section-a' },
    { _id: 'session-b', date: '2026-11-04', occurrenceId: 'lesson-b', sectionId: 'section-b' },
    {
      _id: 'session-next',
      date: '2026-11-05',
      occurrenceId: 'past-lesson',
      sectionId: 'section-a',
    },
  ] as View['sessions'],
  studentRows: [
    { _id: 'one', sessionId: 'session-a', status: 'Present' },
    { _id: 'one', sessionId: 'session-a', status: 'Present' },
    { _id: 'two', sessionId: 'session-a', status: 'NotRecorded' },
    { _id: 'three', sessionId: 'session-b', status: 'Leave' },
    { _id: 'four', sessionId: 'session-next', status: 'Absent' },
    { _id: 'older', sessionId: 'unavailable', status: 'Absent' },
  ] as View['studentRows'],
};

describe('Academics overview permissions', () => {
  it('matches the destination read/monitor grants, even without write access', () => {
    expect(
      academicAreas(['schedule.read', 'learning.monitor', 'assessment.monitor']).map(
        (item) => item.href,
      ),
    ).toEqual(['/timetable', '/learning', '/assessments']);
    expect(academicAreas(['registry.roster']).map((item) => item.href)).toEqual([
      '/registry?view=classes',
    ]);
    expect(
      academicAreas(['attendance.read', 'registry.read', 'assessment.write', 'learning.write']),
    ).toEqual([]);
  });

  it('only renders entitled routes and marks the current page for keyboard and assistive technology', () => {
    const markup = renderToStaticMarkup(
      <AcademicWorkspaceFrame actions={['schedule.read']} current="/timetable">
        <AcademicOverview actions={['schedule.read']} />
      </AcademicWorkspaceFrame>,
    );
    expect(markup).toContain('aria-current="page" href="/timetable"');
    expect(markup).not.toMatch(/href="\/(?:registry|learning|assessments)/);
  });
});

describe('Daily attendance presentation', () => {
  it('counts authorized period marks once and keeps Not recorded, Leave and Absent separate', () => {
    const day = attendanceSelection(source, '2026-11-04', '');
    expect([...day.sections]).toEqual([
      ['section-a', 'A'],
      ['section-b', 'B'],
    ]);
    expect(day.counts).toEqual({ total: 3, present: 1, absent: 0, leave: 1, notRecorded: 1 });
    expect(day.latestDate).toBe('2026-11-05');
    expect(attendanceSelection(source, '2026-11-04', 'section-a').counts).toEqual({
      total: 2,
      present: 1,
      absent: 0,
      leave: 0,
      notRecorded: 1,
    });
    expect(attendanceSelection(source, '', '').visible).toHaveLength(5);
  });

  it('shows an accessible text alternative for populated dates and omits a zero-only chart', () => {
    const current = attendanceSelection(source, '2026-11-04', '');
    const markup = renderToStaticMarkup(<AttendanceSummary counts={current.counts} />);
    expect(markup).toContain('<dt>Absent</dt><dd>0</dd>');
    expect(markup).toContain('<dt>Not recorded</dt><dd>1</dd>');
    expect(markup).toContain('class="attendance-distribution" aria-hidden="true"');
    const empty = attendanceSelection(source, '2026-11-06', '');
    expect(empty.visible).toEqual([]);
    expect(renderToStaticMarkup(<AttendanceSummary counts={empty.counts} />)).toBe('');
  });
});
