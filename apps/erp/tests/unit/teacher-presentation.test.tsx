import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AnchorHTMLAttributes } from 'react';
import {
  TeachingLesson,
  TeachingTimetable,
  TeachingRecordSummary,
  teachingDate,
} from '@/components/teaching-presentation';
import { TeacherOverview } from '@/components/teacher-overview';
import { DashboardWorkspace } from '@/components/dashboard-workspace';
import { LearningWorkspace } from '@/components/learning-workspace';
import {
  teacherAccount,
  teacherDashboard,
  teachingLearning,
  teachingWeek,
} from '../presentation/teacher-fixtures';
import { syntheticOverview } from '../presentation/fixtures';
const source = vi.hoisted(() => ({
  dashboard: null as unknown,
  learning: null as unknown,
  schedule: null as unknown,
  error: '',
  loading: false,
  reads: [] as { area: string; enabled: boolean }[],
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('next/link', () => ({
  default: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} />,
}));
vi.mock('@/components/use-domain-view', () => ({
  useDomainView: (area: string, _path: string, enabled = true) => {
    source.reads.push({ area, enabled });
    return {
      data:
        area === 'dashboard'
          ? source.dashboard
          : area === 'learning'
            ? source.learning
            : source.schedule,
      error: source.error,
      loading: source.loading,
      reload: vi.fn(),
    };
  },
}));
beforeEach(() => {
  source.dashboard = teacherDashboard();
  source.learning = teachingLearning();
  source.schedule = teachingWeek();
  source.error = '';
  source.loading = false;
  source.reads = [];
});
describe('source-faithful Teacher presentation', () => {
  it('keeps civil dates stable and does not fabricate an invalid date', () => {
    expect(teachingDate('2026-10-28')).toBe('Wed 28 Oct');
    expect(teachingDate('not-a-date')).toBe('not-a-date');
  });
  it('renders original lesson facts and an honest missing-room label without fake actions', () => {
    const row = teachingWeek().rows[1];
    const html = renderToStaticMarkup(<TeachingLesson row={row} />);
    for (const value of [
      row.subjectName,
      row.sectionName,
      row.teacherName,
      '09:30–10:30',
      'No room specified',
      'dateTime="2026-10-28"',
    ])
      expect(html).toContain(value);
    expect(html).not.toContain('<button');
    expect(html).not.toContain('href=');
  });
  it('retains seven dates, both authorized lessons and compact honest empty days', () => {
    const html = renderToStaticMarkup(
      <TeachingTimetable week={teachingWeek()} start="2026-10-28" mode="Week" />,
    );
    expect(html.match(/class="teaching-day(?: is-empty)?"/g)).toHaveLength(7);
    expect(html.match(/class="teaching-lesson"/g)).toHaveLength(2);
    expect(html.match(/No authorized lesson\./g)).toHaveLength(6);
    expect(html).toContain('2026-11-04');
    expect(html).toContain('(exclusive)');
  });
  it('keeps every source row in a named, keyboard-scrollable list with proper headings', () => {
    const html = renderToStaticMarkup(
      <TeachingTimetable week={teachingWeek()} start="2026-10-28" mode="List" />,
    );
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('<caption>Authorized weekly lessons</caption>');
    expect(html.match(/scope="col"/g)).toHaveLength(3);
    for (const row of teachingWeek().rows) expect(html).toContain(row.subjectName);
  });
  it('does not invent lessons in an empty authorized schedule', () => {
    const week = teachingWeek();
    week.rows = [];
    const html = renderToStaticMarkup(
      <TeachingTimetable week={week} start={week.start} mode="Week" />,
    );
    expect(html).toContain('No published lessons in your authorized scope');
    expect(html).not.toContain('class="teaching-lesson"');
  });
  it('keeps zero counts and the exact source deadline with Pakistan time', () => {
    const html = renderToStaticMarkup(
      <TeachingRecordSummary widgets={teachingLearning().widgets} />,
    );
    expect(html).toContain('<dd>0</dd>');
    expect(html).toContain('dateTime="2026-10-30T10:00:00.000Z"');
    expect(html).toContain('3:00 pm');
    expect(html).toContain('Asia/Karachi');
    expect(html).toContain('Synthetic published homework deadline');
  });
  it('does not fabricate a deadline for an empty source', () => {
    const html = renderToStaticMarkup(
      <TeachingRecordSummary widgets={{ today: 0, tomorrow: 0, deadlines: [] }} />,
    );
    expect(html).toContain('No recorded upcoming deadlines in your authorized audience.');
    expect(html).not.toContain('<time');
  });
  it('disables ungranted source reads instead of inferring them from a role label', () => {
    const html = renderToStaticMarkup(
      <TeacherOverview today="2026-10-28" canSchedule={false} canLearning={false} />,
    );
    expect(html).toBe('');
    expect(source.reads).toEqual([
      { area: 'scheduling', enabled: false },
      { area: 'learning', enabled: false },
    ]);
  });
  it('limits the dashboard preview honestly and preserves the actual full-source link', () => {
    const week = teachingWeek();
    week.rows = Array.from({ length: 5 }, (_, i) => ({ ...week.rows[0], _id: `synthetic-${i}` }));
    source.schedule = week;
    const html = renderToStaticMarkup(
      <TeacherOverview today="2026-10-28" canSchedule canLearning={false} />,
    );
    expect(html.match(/class="teaching-lesson"/g)).toHaveLength(4);
    expect(html).toContain('Showing the first four returned lessons.');
    expect(html).toContain('href="/timetable"');
    expect(html).not.toContain('href="/learning"');
  });
  it('withholds stale schedule facts while loading and provides an explicit retry on failure', () => {
    source.loading = true;
    let html = renderToStaticMarkup(
      <TeacherOverview today="2026-10-28" canSchedule canLearning={false} />,
    );
    expect(html).toContain('Loading authorized teaching context');
    expect(html).not.toContain('Synthetic scientific inquiry');
    source.loading = false;
    source.error = 'Synthetic denied source';
    html = renderToStaticMarkup(
      <TeacherOverview today="2026-10-28" canSchedule canLearning={false} />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain('Retry teaching schedule');
    expect(html).not.toContain('Synthetic scientific inquiry');
  });
  it('requires both the server-selected Teacher view and current grants before adding context', () => {
    for (const [data, actions] of [
      [teacherDashboard(), []],
      [syntheticOverview('Principal'), teacherAccount().actions],
    ] as const) {
      source.dashboard = data;
      const html = renderToStaticMarkup(
        <DashboardWorkspace
          roles={['Teacher', 'Principal']}
          today="2026-10-28"
          actions={[...actions]}
        />,
      );
      expect(html).not.toContain('Authorized teaching sources');
      expect(source.reads.every((r) => r.area === 'dashboard')).toBe(true);
      source.reads = [];
    }
    source.dashboard = teacherDashboard();
    const html = renderToStaticMarkup(
      <DashboardWorkspace
        roles={['Teacher']}
        today="2026-10-28"
        actions={teacherAccount().actions}
      />,
    );
    expect(html).toContain('Authorized teaching sources');
  });
  it('preserves grant and owner conditions for learning edit actions, the policy and attachments', () => {
    const me = teacherAccount();
    const render = (actions: string[], userId: string) =>
      renderToStaticMarkup(
        <LearningWorkspace csrf="synthetic-not-authority" actions={actions} userId={userId} />,
      );
    let html = render(me.actions, me.id);
    expect(html).toContain('Edit current draft');
    expect(html).toContain('edit cutoff 7 days');
    expect(html).toContain('Private attachments');
    expect(html.replace(/<[^>]+>/g, '')).toContain('Assignment · 2026-10-28 · Draft');
    expect(html).toContain('class="state-badge state-pending">Draft</span>');
    html = render(me.actions, 'synthetic-other-actor');
    expect(html).not.toContain('Edit current draft');
    html = render(['learning.read'], me.id);
    expect(html).not.toContain('teacher-experience');
    expect(html).not.toContain('Save learning draft');
    expect(html).not.toContain('Edit current draft');
    expect(html).toContain('Recorded diary and deadlines');
  });
});
