import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReportWorkspace } from '@/components/report-workspace';
import { noticeState } from '@/components/communication-records';
import { CommunicationWorkspace } from '@/components/communication-workspace';
import { NotificationsWorkspace } from '@/components/notification-bell';
import { AssistantWorkspace } from '@/components/assistant-workspace';

const mocked = vi.hoisted(() => ({ query: '', data: null as unknown, reload: vi.fn() }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(mocked.query),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/components/use-domain-view', () => ({
  useDomainView: () => ({ data: mocked.data, loading: false, error: '', reload: mocked.reload }),
}));
const report = {
  canGenerate: true,
  canReview: true,
  canAnalytics: true,
  fullClassAllowed: true,
  jobs: [],
  ownReports: [],
  hasNext: false,
};
const job = {
  id: 'synthetic-report',
  kind: 'ClassSummary',
  section: 'Synthetic Section',
  subject: 'Synthetic Subject',
  from: '2026-11-01',
  to: '2026-11-01',
  total: 2,
  progress: 1,
  attempt: 1,
  createdAt: '2026-11-01T10:00:00Z',
  expiresAt: '2026-11-01T10:30:00Z',
  artifacts: [{ id: 'synthetic-artifact', kind: 'StudentPDF', studentId: null }],
};
const communications = { notices: [], tickets: [], ticketPage: 1, today: '2026-11-02' };

beforeEach(() => {
  mocked.query = '';
  mocked.data = null;
});

describe('Report center and result presentation', () => {
  it('shows the four supported templates and school academic analytics for the permitted role', () => {
    mocked.data = report;
    const markup = renderToStaticMarkup(<ReportWorkspace csrf="synthetic" />);
    expect(markup.match(/Set up /g)).toHaveLength(4);
    expect(markup).toContain('Set up Student PTM report');
    expect(markup).toContain('Set up Student report bundle');
    expect(markup).toContain('Academic analytics');
    expect(markup).not.toMatch(/Financial|Attendance PDF/);
  });

  it('shows only the own-release empty state for a student without report jobs or generation', () => {
    mocked.data = { ...report, canGenerate: false, canReview: false, canAnalytics: false };
    const markup = renderToStaticMarkup(<ReportWorkspace csrf="synthetic" student />);
    expect(markup).toContain('No released reports');
    expect(markup).not.toMatch(/Set up|Academic analytics|Report jobs/);
  });

  it.each([
    ['Pending', 'Queued'],
    ['Running', 'Processing'],
    ['Failed', 'The PDF service could not start. No file was generated.'],
    ['Expired', 'Files are no longer available.'],
  ])('does not offer even a stale artifact for a %s job', (state, label) => {
    mocked.query = 'view=jobs';
    mocked.data = {
      ...report,
      jobs: [
        {
          ...job,
          state,
          canRetry: state === 'Failed',
          failures: state === 'Failed' ? [{ code: 'REPORT_GENERATION_UNAVAILABLE' }] : [],
        },
      ],
    };
    const markup = renderToStaticMarkup(<ReportWorkspace csrf="synthetic" />);
    expect(markup).toContain(label);
    expect(markup).not.toContain('Download student PDF');
    expect(markup.includes('Retry report')).toBe(state === 'Failed');
  });

  it('labels partial completion and preserves downloads of finished artifacts', () => {
    mocked.query = 'view=jobs';
    mocked.data = {
      ...report,
      jobs: [{ ...job, state: 'Completed', failures: [{ code: 'STUDENT_PDF_FAILED' }] }],
    };
    const markup = renderToStaticMarkup(<ReportWorkspace csrf="synthetic" />);
    expect(markup).toContain('Partially completed');
    expect(markup).toContain('Download student PDF');
    expect(markup).not.toContain('Release own-student PDFs');
  });
});

describe('Private communications presentation', () => {
  it('distinguishes scheduling and the exclusive end date from review', () => {
    const dates = { start: '2026-11-03', end: '2026-11-06' };
    expect(noticeState({ ...dates, state: 'InReview' }, '2026-11-02')).toBe('In review');
    expect(noticeState({ ...dates, state: 'Published' }, '2026-11-02')).toBe('Scheduled');
    expect(noticeState({ ...dates, state: 'Published' }, '2026-11-03')).toBe('Active');
    expect(noticeState({ ...dates, state: 'Published' }, '2026-11-06')).toBe('Ended');
  });

  it('limits ordinary support navigation and hides advanced settings from a Student', () => {
    mocked.data = communications;
    mocked.query = 'view=settings';
    const markup = renderToStaticMarkup(
      <CommunicationWorkspace
        csrf="synthetic"
        actions={['notice.read', 'notification.manage', 'ticket.create']}
        roles={['Student']}
        userId="synthetic"
      />,
    );
    expect(markup).toContain('No notices to show');
    expect(markup).toContain('view=support');
    expect(markup).toContain('view=notifications');
    expect(markup).not.toMatch(/New notice|Settings &amp; delivery|Designated support handlers/);
  });

  it('uses the returned unread count and omits links to unavailable records', () => {
    mocked.data = {
      unread: 2,
      notifications: [
        {
          id: 'retained',
          title: 'Private record no longer available',
          href: null,
          createdAt: '2026-11-01T10:00:00Z',
        },
      ],
    };
    const markup = renderToStaticMarkup(<NotificationsWorkspace csrf="synthetic" />);
    expect(markup).toContain('2 unread');
    expect(markup).toContain('Mark as read');
    expect(markup).not.toContain('href=');
  });

  it('shows availability instead of an interactive assistant form when the adapter is disabled', () => {
    mocked.data = { adapter: 'disabled', availableTools: ['getOwnProfile'] };
    const markup = renderToStaticMarkup(<AssistantWorkspace csrf="synthetic" />);
    expect(markup).toContain('The local assistant is unavailable.');
    expect(markup).not.toMatch(/<form|\/assistant\/actions/);
  });
});
