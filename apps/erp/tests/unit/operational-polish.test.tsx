import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AnchorHTMLAttributes } from 'react';
import { DashboardWorkspace } from '@/components/dashboard-workspace';
import { validateConfig } from '@/server/config';
import { simpleAccount, simpleOverview } from '../presentation/simple-fixtures';
import { teacherDashboard } from '../presentation/teacher-fixtures';
import type { RoleName } from '@/server/identity/types';
const source = vi.hoisted(() => ({ data: null as unknown }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('next/link', () => ({
  default: (p: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...p} />,
}));
vi.mock('@/components/use-domain-view', () => ({
  useDomainView: (area: string) => ({
    data: area === 'dashboard' ? source.data : null,
    error: '',
    loading: false,
    reload: vi.fn(),
  }),
}));
beforeEach(() => {
  source.data = null;
});
const tasks = (role: RoleName) => {
  const me = simpleAccount(role);
  return (
    renderToStaticMarkup(
      <DashboardWorkspace
        roles={me.roles}
        actions={me.actions}
        userId={me.id}
        today="2026-10-28"
      />,
    ).match(/<section class="dashboard-tasks"[\s\S]*?<\/section>/)?.[0] ?? ''
  );
};
const destinations = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((x) => x[1]);
describe('progressive task presentation retains authorized destinations', () => {
  for (const role of ['Student', 'Clerk'] as const)
    it(`keeps all ${role} tasks in the document with a native secondary disclosure`, () => {
      const data = simpleOverview(role);
      source.data = data;
      const html = tasks(role);
      expect(html).toContain('<summary>More tasks and account</summary>');
      expect(html).not.toContain('<details class="dashboard-more-tasks" open');
      expect(destinations(html).sort()).toEqual(
        [...data.journeys.map((x) => x.href), '/account'].sort(),
      );
    });
  for (const role of ['Teacher', 'Staff'] as const)
    it(`keeps the short ${role} task set primary and account in the disclosure`, () => {
      const data = role === 'Teacher' ? teacherDashboard() : simpleOverview(role);
      source.data = data;
      const [primary, secondary] = tasks(role).split('<details');
      expect(destinations(primary)).toHaveLength(Math.min(4, data.journeys.length));
      expect(secondary).toContain('href="/account"');
      expect(secondary).not.toContain(' open');
    });
});
describe('new demo setup must not silently widen the existing database/origin boundary', () => {
  it('rejects an arbitrary alternate MongoDB port before connecting', () => {
    const u = new URL(process.env.ERP_MONGODB_URI!);
    u.port = '27029';
    expect(() => validateConfig({ ...process.env, ERP_MONGODB_URI: u.href })).toThrow(
      'ERP_DATABASE_BOUNDARY_INVALID',
    );
  });
  it('rejects a proposed plain-HTTP demo origin before starting the application', () => {
    expect(() =>
      validateConfig({ ...process.env, ERP_APP_ORIGIN: 'http://127.0.0.1:4706' }),
    ).toThrow('ERP_CONFIGURATION_INVALID');
  });
});
