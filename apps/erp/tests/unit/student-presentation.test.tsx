import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AnchorHTMLAttributes } from 'react';
import { StudentResults } from '@/components/student-results';
import { StudentOverview } from '@/components/student-overview';
import { DashboardWorkspace } from '@/components/dashboard-workspace';
import { LearningWorkspace } from '@/components/learning-workspace';
import { AssessmentWorkspace } from '@/components/assessment-workspace';
import {
  studentAccount,
  studentDay,
  studentDashboard,
  studentLearning,
  studentWeek,
  studentAssessment,
  studentResultsFixture,
} from '../presentation/student-fixtures';
const source = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  loading: false,
  error: '',
  reads: [] as { area: string; path: string; enabled: boolean }[],
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('next/link', () => ({
  default: (p: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...p} />,
}));
vi.mock('@/components/use-domain-view', () => ({
  useDomainView: (area: string, path: string, enabled = true) => {
    source.reads.push({ area, path, enabled });
    return {
      data: enabled ? source.data[area] : null,
      loading: enabled && source.loading,
      error: source.error,
      reload: vi.fn(),
    };
  },
}));
const html = (node: React.ReactNode) => renderToStaticMarkup(node);
function reset() {
  source.data = {};
  source.reads = [];
  source.loading = false;
  source.error = '';
}
describe('Student results retain exact published meanings and table contracts', () => {
  it('keeps a true zero distinct from three null-score states, with semantic table/cell roles', () => {
    const markup = html(<StudentResults results={studentResultsFixture()} />);
    expect(markup).toContain('role="table"');
    expect(markup).toContain('<caption>Own published results</caption>');
    expect(markup).toContain('aria-hidden="true">Points</span>0.00 / 100.00');
    expect(markup.match(/Not assessed/g)).toHaveLength(3);
    for (const value of ['Scored', 'Not recorded', 'Absent', 'Exempt'])
      expect(markup).toContain(value);
    expect(markup).not.toContain('PolicyPending');
    expect(markup).toContain('Grade pending');
  });
  it('preserves publication identifiers, history ordering, source totals and download URLs', () => {
    const data = studentResultsFixture();
    data.rows[0].publicationNumber = 3;
    data.summary.totalUnits = 12345;
    data.summary.assessedMaximumUnits = 20000;
    const before = JSON.stringify(data),
      markup = html(<StudentResults results={data} />);
    expect(markup).toContain('Current published total 123.45 / assessed maximum 200.00');
    for (const row of data.rows)
      expect(markup).toContain(
        `/api/assessments/${row.assessmentId}/sheet?publicationId=${row.publicationId}`,
      );
    expect(markup.indexOf(data.rows[0].title)).toBeLessThan(markup.indexOf(data.rows[1].title));
    expect(markup.match(/Download own result sheet/g)).toHaveLength(4);
    expect(JSON.stringify(data)).toBe(before);
  });
  it('distinguishes no matching published results from missing marks', () => {
    const data = studentResultsFixture();
    data.rows = [];
    const markup = html(<StudentResults results={data} />);
    expect(markup).toContain('No published results match these filters.');
    expect(markup).not.toContain('Not assessed /');
    expect(markup).not.toContain('unreleased');
  });
  it('shows only the supplied grade, percentage and synthetic scheme without calculating one', () => {
    const data = studentResultsFixture();
    data.rows[0].grade = 'Source grade';
    data.rows[0].percentageBasisPoints = 7500;
    data.rows[0].grading = {
      id: 'synthetic-scheme',
      name: 'Synthetic source scheme',
      version: 2,
      syntheticOnly: true,
    };
    const markup = html(<StudentResults results={data} />);
    expect(markup).toContain('Source grade · 75.00%');
    expect(markup).toContain('Synthetic source scheme v2 (synthetic)');
  });
});
describe('Student dashboard uses actual grants and source-owned context', () => {
  it('prioritizes existing academic tasks without adding or dropping destinations', () => {
    reset();
    const data = studentDashboard();
    source.data = {
      dashboard: data,
      scheduling: studentWeek(),
      learning: studentLearning(),
    };
    const markup = html(
      <DashboardWorkspace
        roles={['Student']}
        actions={studentAccount().actions}
        userId={studentAccount().id}
        today={studentDay}
      />,
    );
    const tasks = markup.slice(
      markup.indexOf('aria-label="Your available tasks"'),
      markup.indexOf('aria-label="My authorized daily sources"'),
    );
    const links = [...tasks.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    expect(links.slice(0, 3)).toEqual(['/timetable', '/learning', '/attendance']);
    expect(links.sort()).toEqual([...data.journeys.map((j) => j.href), '/account'].sort());
    expect(tasks).toContain('>Homework</span>');
    expect(markup).toContain('Activity &amp; follow-up');
  });
  it('does not treat an assigned Student label as academic source authority', () => {
    reset();
    source.data = { dashboard: studentDashboard() };
    const markup = html(
      <DashboardWorkspace
        roles={['Student']}
        actions={[]}
        userId={studentAccount().id}
        today={studentDay}
      />,
    );
    expect(markup).not.toContain('My authorized daily sources');
    expect(source.reads.filter((r) => r.area !== 'dashboard').every((r) => !r.enabled)).toBe(true);
  });
  it('keeps legacy/mixed elevated dashboard compositions outside the Student summary', () => {
    for (const actions of [['learning.write'], ['learning.monitor'], ['schedule.manage']]) {
      reset();
      source.data = { dashboard: studentDashboard() };
      expect(
        html(
          <DashboardWorkspace
            roles={['Student']}
            actions={actions}
            userId={studentAccount().id}
            today={studentDay}
          />,
        ),
      ).not.toContain('My authorized daily sources');
    }
  });
  it('never labels broader learning DTOs as own Student information', () => {
    reset();
    const data = studentLearning();
    data.studentId = undefined;
    source.data = { learning: data };
    const markup = html(
      <StudentOverview
        today={studentDay}
        userId={studentAccount().id}
        canSchedule={false}
        canLearning
      />,
    );
    expect(markup).toContain('No learning summary is available for your profile.');
    expect(markup).not.toContain('Synthetic homework:');
  });
  it('lists only current-user submission statuses and labels drafts as unsubmitted', () => {
    reset();
    const data = studentLearning('Draft');
    data.submissions.push({
      ...data.submissions[0],
      _id: 'other',
      ownerId: 'other',
      state: 'Reviewed',
    });
    source.data = { learning: data };
    const markup = html(
      <StudentOverview
        today={studentDay}
        userId={studentAccount().id}
        canSchedule={false}
        canLearning
      />,
    );
    expect(markup).toContain('Draft (not submitted)');
    expect(markup).not.toContain('— Reviewed');
  });
  it('labels the four-submission preview cap and leaves complete records in Learning', () => {
    reset();
    const data = studentLearning('Draft');
    data.submissions = Array.from({ length: 6 }, (_, i) => ({
      ...data.submissions[0],
      _id: `synthetic-submission-${i}`,
    }));
    source.data = { learning: data };
    const markup = html(
      <StudentOverview
        today={studentDay}
        userId={studentAccount().id}
        canSchedule={false}
        canLearning
      />,
    );
    expect(markup.match(/Draft \(not submitted\)/g)).toHaveLength(4);
    expect(markup).toContain('First four shown. Open Homework for all submissions.');
  });
  it('withholds source facts while loading or failed and offers safe retry', () => {
    reset();
    source.data = { learning: studentLearning() };
    source.loading = true;
    expect(
      html(
        <StudentOverview
          today={studentDay}
          userId={studentAccount().id}
          canSchedule={false}
          canLearning
        />,
      ),
    ).not.toContain('Synthetic homework:');
    source.loading = false;
    source.error = 'Synthetic denied';
    const markup = html(
      <StudentOverview
        today={studentDay}
        userId={studentAccount().id}
        canSchedule={false}
        canLearning
      />,
    );
    expect(markup).toContain('role="alert"');
    expect(markup).toContain('Retry my learning summary');
    expect(markup).not.toContain('Synthetic homework:');
  });
});
describe('Student learning and result boundaries remain intact', () => {
  it('keeps exact own draft actions and no Teacher edit or publish tools', () => {
    reset();
    source.data = { learning: studentLearning('Draft') };
    const markup = html(
      <LearningWorkspace
        csrf="synthetic-only"
        actions={studentAccount().actions}
        userId={studentAccount().id}
      />,
    );
    for (const label of [
      'My submission',
      'Not submitted',
      'Revise own submission',
      'Save submission text',
      'I confirm this submission attempt',
      'Submit own work',
      'Submission deadline',
    ])
      expect(markup).toContain(label);
    for (const label of [
      'Create diary, homework or material',
      'Apply publication transition',
      'Teacher feedback</label>',
    ])
      expect(markup).not.toContain(label);
    expect(markup).toContain('/api/learning/files/00000000-0000-4000-8000-000000000030');
    expect(markup).not.toContain('href="/api/learning/files/00000000-0000-4000-8000-000000000031');
  });
  it('does not expose owner edit controls when the returned submission belongs to another user', () => {
    reset();
    source.data = { learning: studentLearning('Reviewed') };
    const markup = html(
      <LearningWorkspace csrf="synthetic-only" actions={studentAccount().actions} userId="other" />,
    );
    expect(markup).not.toContain('Revise own submission');
    expect(markup).not.toContain('Submit own work');
  });
  it('keeps published result rows out of loading and error presentations', () => {
    for (const state of ['loading', 'error']) {
      reset();
      source.data = { assessments: studentAssessment() };
      source.loading = state === 'loading';
      source.error = state === 'error' ? 'Synthetic source failure' : '';
      const markup = html(
        <AssessmentWorkspace
          csrf="synthetic-only"
          actions={studentAccount().actions}
          userId={studentAccount().id}
        />,
      );
      expect(markup).not.toContain('Synthetic zero-score assessment</strong>');
      expect(markup).toContain(
        state === 'loading' ? 'Loading own published results' : 'Retry before relying',
      );
    }
  });
});
