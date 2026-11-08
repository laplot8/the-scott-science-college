import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AnchorHTMLAttributes } from 'react';
import { DashboardWorkspace } from '@/components/dashboard-workspace';
import { PrincipalWorkspace } from '@/components/principal-workspace';
import { ReportWorkspace } from '@/components/report-workspace';
import {
  principalQueues,
  type PrincipalQueue,
  type PrincipalOverview,
} from '@/components/principal-overview';
import {
  principalFilters,
  projectPrincipalOverview,
  readPrincipalPresentation,
} from '@/app/dashboard/principal-presentation';
import { AppError } from '@/server/http';
import type { Context } from '@/server/identity/types';
import { principalFinance, principalOverview } from '../presentation/principal-fixtures';

const source = vi.hoisted(() => ({
  dashboard: vi.fn(),
  registry: vi.fn(),
  clientRead: vi.fn(() => ({
    data: null as unknown,
    error: '',
    loading: false,
    reload: vi.fn(),
  })),
}));
vi.mock('next/link', () => ({
  default: (p: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...p} />,
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams('role=Principal&search=fee'),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/server/dashboard/service', () => ({ dashboardView: source.dashboard }));
vi.mock('@/server/registry/service', () => ({ listRecords: source.registry }));
vi.mock('@/components/use-domain-view', () => ({ useDomainView: source.clientRead }));

const id = '65a1d63d-792a-4f90-8a52-e7bb63b456dd';
const ctx = {} as Context;
function raw(queue: PrincipalQueue = 'approvals') {
  const view = principalOverview();
  const [label, href] = principalQueues[queue];
  return {
    ...view,
    activeStudentCount: 27,
    search: label,
    total: 1,
    hasNext: false,
    exceptions: [{ id, label, href }],
  };
}
const render = (
  overview?: PrincipalOverview,
  errorCode?: string,
  canCheckFeeStatus = false,
  queue: PrincipalQueue = 'approvals',
) =>
  renderToStaticMarkup(
    <PrincipalWorkspace
      overview={overview}
      errorCode={errorCode}
      filters={{ queue }}
      today="2026-11-05"
      canCheckFeeStatus={canCheckFeeStatus}
    />,
  );

beforeEach(() => {
  vi.clearAllMocks();
  source.dashboard.mockResolvedValue(raw());
});

describe('Principal projection and negative financial exposure', () => {
  it('never serializes monetary values, raw basis, finance links or an unknown card even in closed markup', () => {
    const full = raw();
    full.cards.unshift({
      label: 'Visible learning items',
      value: principalFinance.receivable,
      href: '/learning',
      basis: 'PRIVATE SYNTHETIC AMOUNT',
    });
    full.cards.push({
      label: 'Future payroll total',
      value: '2323232323',
      href: '/registry',
      basis: 'PRIVATE SYNTHETIC AMOUNT',
    });
    full.journeys.push({
      href: '/unknown-export',
      label: 'Finance download',
      action: 'fees.read',
      roles: ['Principal'],
    });
    const original = structuredClone(full);
    const safe = projectPrincipalOverview(full, 'approvals', ['report.read', 'assessment.monitor']);
    const output = JSON.stringify(safe) + render(safe);
    for (const [key, value] of Object.entries(principalFinance)) {
      expect(output).not.toContain(key);
      expect(output).not.toContain(value);
    }
    expect(output).not.toMatch(
      /2323232323|PRIVATE SYNTHETIC AMOUNT|Finance ·|Pending fee approvals|salary proposals|Denied authorization events|data-source=|data-review=|\/fees|\/payroll|\/unknown-export/i,
    );
    expect(safe.metrics.learning).toBeUndefined();
    expect(safe.metrics.present).toBe(42);
    expect(safe.metrics.leave).toBe(0);
    expect(safe.journeys).toContain('/reports');
    expect(safe.reviews).toEqual([id]);
    expect(full).toEqual(original);
  });

  it('withholds the entire result if the server returns a different role or an unexpected review row', () => {
    const full = raw();
    expect(() => projectPrincipalOverview({ ...full, role: 'Clerk' }, 'approvals')).toThrow(
      AppError,
    );
    expect(() => projectPrincipalOverview({ ...full, search: '' }, 'approvals')).toThrow(AppError);
    for (const extra of [
      { id, label: 'Pending fee approvals', href: '/fees' },
      { ...full.exceptions[0], href: '/payroll' },
      { ...full.exceptions[0], id: principalFinance.receivable },
    ]) {
      expect(() =>
        projectPrincipalOverview({ ...full, exceptions: [...full.exceptions, extra] }, 'approvals'),
      ).toThrow(AppError);
    }
  });

  it('fixes role and queue on the server and uses the dashboard count without reading the privileged Registry', async () => {
    const filters = principalFilters({
      role: 'Clerk',
      search: 'fees',
      queue: 'payroll',
      from: '2026-11-04',
      page: '2',
    });
    expect(filters).toEqual({
      from: '2026-11-04',
      to: undefined,
      sectionId: undefined,
      page: '2',
      queue: 'approvals',
    });
    const safe = await readPrincipalPresentation(ctx, filters, ['report.read']);
    expect(source.dashboard).toHaveBeenCalledExactlyOnceWith(ctx, {
      role: 'Principal',
      from: '2026-11-04',
      to: undefined,
      sectionId: undefined,
      page: '2',
      search: principalQueues.approvals[0],
    });
    expect(source.registry).not.toHaveBeenCalled();
    expect(safe.activeStudents).toBe(27);
    expect(JSON.stringify(safe)).not.toContain('PRIVATE SYNTHETIC REGISTRY ROW');
  });

  it('omits the school profile total for a section or when the Principal registry task is absent', async () => {
    source.dashboard.mockResolvedValueOnce({ ...raw(), sectionId: id });
    const scoped = await readPrincipalPresentation(ctx, principalFilters({ sectionId: id }), []);
    expect(scoped.activeStudents).toBeUndefined();
    expect(scoped.journeys).not.toContain('/reports');
    source.dashboard.mockResolvedValueOnce({
      ...raw(),
      activeStudentCount: undefined,
      journeys: [],
    });
    const limited = await readPrincipalPresentation(ctx, principalFilters({}), []);
    expect(limited.activeStudents).toBeUndefined();
    expect(source.registry).not.toHaveBeenCalled();
  });

  it('propagates actual step-up denials without loading optional registry data', async () => {
    const error = new AppError('MFA_REQUIRED', 403);
    source.dashboard.mockRejectedValueOnce(error);
    await expect(readPrincipalPresentation(ctx, { queue: 'approvals' }, [])).rejects.toBe(error);
    expect(source.registry).not.toHaveBeenCalled();
    const html = render(projectPrincipalOverview(raw(), 'approvals'), 'MFA_REQUIRED');
    expect(html).toContain('role="alert"');
    expect(html).toContain('href="/account?stepUp=dashboard"');
    expect(html).not.toContain('Present marks');
    expect(html).not.toContain('Needs attention');
  });

  it('will not enable the legacy dashboard client read for a Principal with multiple roles', () => {
    const html = renderToStaticMarkup(
      <DashboardWorkspace roles={['Clerk', 'Principal']} today="2026-11-05" />,
    );
    expect(source.clientRead).toHaveBeenCalledExactlyOnceWith(
      'dashboard',
      '?role=Principal&search=fee',
      false,
    );
    expect(html).toBe('');
  });

  it('opens the authorized report listing without making an unsolicited analytics read', () => {
    const html = renderToStaticMarkup(<ReportWorkspace csrf="synthetic" />);
    expect(source.clientRead).toHaveBeenCalledWith('reports', 'view?page=1');
    expect(source.clientRead).toHaveBeenCalledTimes(1);
    expect(html).not.toMatch(/Finance|Load analytics|Finance cash/i);
  });
});

describe('Principal academic experience', () => {
  it('leads with the academic metrics, labels exact attendance values and retains each authorized action', () => {
    const safe = projectPrincipalOverview(raw(), 'approvals', [
      'report.read',
      'assessment.monitor',
    ]);
    const html = render(safe);
    expect(html).toContain('<h1>Good day, Principal</h1>');
    expect(html.indexOf('Academic highlights')).toBeLessThan(html.indexOf('Needs attention'));
    expect(html).toContain('Assessment approvals');
    expect(html).toContain('1 item');
    expect(html).toContain('Active students');
    expect(html).toContain('Present marks in range');
    expect(html).toContain('Pending academic reviews');
    expect(html).toContain('Teaching allocations');
    expect(html).toContain('Learning activity');
    expect(html).toContain('Attendance breakdown');
    expect(html).not.toContain('<details class="principal-analytics"');
    expect(html).toContain('Absences count when recorded');
    expect(html).toMatch(/<dt>Present<\/dt><dd>.*?<span>42<\/span>/);
    expect(html).toMatch(/<dt>Leave<\/dt><dd>.*?<span>0<\/span>/);
    expect(html).not.toContain('Student fee status');
    const withStatus = render(safe, undefined, true);
    expect(withStatus).toContain('aria-haspopup="dialog"');
    expect(withStatus).toContain('Student fee status');
    expect(withStatus).not.toContain('Find students for fee status');
    const tasks = [...html.matchAll(/data-task-href="([^"]+)"/g)].map(([, href]) => href);
    expect(tasks.toSorted()).toEqual(safe.journeys.toSorted());
    expect(source.clientRead).not.toHaveBeenCalled();
  });

  it('labels the selected review category without treating its total as pending approvals', () => {
    const safe = projectPrincipalOverview(raw('timetable'), 'timetable');
    const html = render(safe, undefined, false, 'timetable');
    expect(html).toContain('<h2>Timetable gaps</h2>');
    expect(html).toContain('Open timetable');
    expect(html).not.toContain('Pending academic reviews');
  });

  it('does not invent absent values or disable recovery from an empty pagination page', () => {
    const full = raw();
    const safe = projectPrincipalOverview(
      { ...full, activeStudentCount: undefined, cards: [], page: 3, exceptions: [] },
      'approvals',
      ['assessment.monitor'],
    );
    const html = render(safe);
    expect(html).toContain('Attendance counts are unavailable');
    expect(html).not.toContain('Active students');
    expect(html).not.toContain('Student attendance');
    expect(html).not.toContain('Teaching allocations');
    expect(html).toContain('No records on this page');
    expect(html).toContain('>Previous</button>');
    expect(html).toContain('disabled="">Next</button>');
  });
});
