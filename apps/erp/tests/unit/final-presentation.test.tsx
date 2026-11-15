import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AnchorHTMLAttributes } from 'react';
import { DashboardWorkspace } from '@/components/dashboard-workspace';
import { simpleAccount, simpleOverview } from '../presentation/simple-fixtures';
import { teacherDashboard, teachingLearning, teachingWeek } from '../presentation/teacher-fixtures';
import { reviewRoles } from '../presentation/fixtures';
const source = vi.hoisted(() => ({
  data: null as unknown,
  loading: false,
  error: '',
  reads: [] as string[],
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
  useDomainView: (area: string) => {
    source.reads.push(area);
    return {
      data:
        area === 'dashboard'
          ? source.data
          : area === 'scheduling'
            ? teachingWeek()
            : teachingLearning(),
      loading: source.loading,
      error: source.error,
      reload: vi.fn(),
    };
  },
}));
beforeEach(() => {
  source.data = teacherDashboard();
  source.loading = false;
  source.error = '';
  source.reads = [];
});
const render = (role: (typeof reviewRoles)[number]) => {
  const me = simpleAccount(role);
  return renderToStaticMarkup(
    <DashboardWorkspace roles={me.roles} actions={me.actions} userId={me.id} today="2026-10-28" />,
  );
};
describe('final cross-role task discovery preserves sources and authority', () => {
  for (const role of reviewRoles.filter((role) => role !== 'Principal'))
    it(`retains exactly the server-selected ${role} task destinations and account`, () => {
      const data = role === 'Teacher' ? teacherDashboard() : simpleOverview(role);
      source.data = data;
      const html = render(role),
        tasks = html.match(/<section class="dashboard-tasks"[\s\S]*?<\/section>/)?.[0] ?? '';
      expect(tasks).not.toBe('');
      expect([...tasks.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).sort()).toEqual(
        [...data.journeys.map((j) => j.href), '/account'].sort(),
      );
      expect(html.match(/aria-label="Your available tasks"/g)).toHaveLength(1);
    });
  it('adds the Staff self-service payroll shortcut only for a current payroll read grant', () => {
    const account = simpleAccount('Staff');
    source.data = { ...simpleOverview('Staff'), journeys: [], cards: [] };
    const workspace = (actions: string[]) =>
      renderToStaticMarkup(
        <DashboardWorkspace
          roles={account.roles}
          actions={actions}
          userId={account.id}
          today="2026-10-28"
        />,
      );
    expect(workspace(['profile.read'])).not.toContain('href="/payroll"');
    expect(workspace(['profile.read', 'payroll.read'])).toContain('href="/payroll"');
  });
  it('prioritizes daily tasks without adding routes and moves account into the secondary list', () => {
    const html = render('Teacher');
    const block = html.match(/<section class="dashboard-tasks"[\s\S]*?<\/section>/)?.[0] ?? '';
    const primary = block.split('<details')[0];
    expect([...primary.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).toEqual([
      '/timetable',
      '/attendance',
      '/learning',
      '/assessments',
    ]);
    expect(primary).not.toContain('href="/account"');
    expect(block).toContain('href="/account"');
  });
  it('places Teacher task choices before full context and filters, retaining the original source reads', () => {
    const html = render('Teacher');
    expect(html.indexOf('Your available tasks')).toBeLessThan(
      html.indexOf('Authorized teaching sources'),
    );
    expect(html.indexOf('Your available tasks')).toBeLessThan(html.indexOf('Overview filters'));
    expect(source.reads).toEqual(['dashboard', 'scheduling', 'learning']);
    for (const value of [
      'Synthetic scientific inquiry',
      'Synthetic published homework deadline',
      'Teaching follow-up',
      'Apply overview filters',
    ])
      expect(html).toContain(value);
  });
  for (const state of ['loading', 'error'] as const)
    it(`withholds stale task links during ${state}`, () => {
      source.loading = state === 'loading';
      source.error = state === 'error' ? 'Synthetic denied source' : '';
      source.data = null;
      const html = render('Teacher');
      expect(html).not.toContain('Your available tasks');
      expect(source.reads).toEqual(['dashboard']);
      expect(html).toContain(
        state === 'loading' ? 'Loading authorized sources' : 'Synthetic denied source',
      );
    });
  it('does not add source requests or infer teaching authority from the role name', () => {
    const html = renderToStaticMarkup(
      <DashboardWorkspace roles={['Teacher']} actions={[]} today="2026-10-28" />,
    );
    expect(html).not.toContain('Authorized teaching sources');
    expect(source.reads).toEqual(['dashboard']);
  });
});
