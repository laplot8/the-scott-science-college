import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AnchorHTMLAttributes } from 'react';
import { reviewRoles, syntheticAccount, syntheticOverview } from '../presentation/fixtures';
import { SessionNavigation } from '@/components/workspace-navigation';
import { WorkspaceShell } from '@/components/workspace-shell';
import { AccountSecurity } from '@/components/identity-forms';
import { DashboardWorkspace } from '@/components/dashboard-workspace';
const view = vi.hoisted(() => ({
  data: null as unknown,
  error: '',
  loading: false,
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('next/link', () => ({
  default: (props: AnchorHTMLAttributes<HTMLAnchorElement> & { prefetch?: boolean }) => {
    const anchor = { ...props };
    delete anchor.prefetch;
    return <a {...anchor} />;
  },
}));
vi.mock('@/components/use-domain-view', () => ({
  useDomainView: () => ({ ...view, reload: vi.fn() }),
}));
beforeEach(() => {
  view.data = syntheticOverview('Staff');
  view.error = '';
  view.loading = false;
});
describe('presentation respects the existing session DTO and current action grants', () => {
  for (const role of reviewRoles)
    it(`${role} navigation keeps current routes and account access`, () => {
      const html = renderToStaticMarkup(<SessionNavigation me={syntheticAccount(role)} />);
      expect(html).toContain('aria-label="ERP account navigation"');
      expect(html).toContain('href="/dashboard" aria-current="page"');
      expect(html).toContain('href="/account"');
      expect(html.includes('href="/assistant"')).toBe(role !== 'Principal');
      expect(html).toContain('aria-hidden="true"');
      expect(html.includes('href="/accounts"')).toBe(role === 'Principal');
      expect(html.includes('href="/fees"')).toBe(['Clerk', 'Student'].includes(role));
      expect(html.includes('href="/payroll"')).toBe(role !== 'Student' && role !== 'Principal');
      expect(html).not.toContain('href="/notifications"');
    });
  it('does not infer permissions from the displayed Principal role', () => {
    const me = syntheticAccount('Principal');
    me.actions = [];
    const html = renderToStaticMarkup(<SessionNavigation me={me} />);
    for (const route of ['/accounts', '/fees', '/payroll', '/registry', '/reports'])
      expect(html).not.toContain(`href="${route}"`);
    expect(html).toContain('href="/account"');
  });
  it('retains the existing MFA-dependent assistant and notification visibility', () => {
    const me = syntheticAccount('Principal');
    me.needsMfa = true;
    const html = renderToStaticMarkup(<SessionNavigation me={me} />);
    expect(html).not.toContain('href="/assistant"');
    expect(html).not.toContain('Notifications (');
    expect(html).toContain('href="/account"');
  });
  it('server markup preserves hydration-disabled actions and does not embed the CSRF value', () => {
    const me = syntheticAccount('Student');
    const html = renderToStaticMarkup(<SessionNavigation me={me} />);
    expect(html).not.toContain(me.csrf);
    expect(html).toContain('disabled=""');
    expect(html).toContain('aria-haspopup="dialog"');
  });
  it('shell exposes one page heading, current breadcrumb and assigned role context', () => {
    const html = renderToStaticMarkup(
      <WorkspaceShell me={syntheticAccount('Principal')} title="Synthetic page">
        Synthetic content
      </WorkspaceShell>,
    );
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('aria-current="page">Synthetic page');
    expect(html).toContain('aria-label="Current assigned roles"');
    expect(html).toContain('Synthetic content');
  });
});
describe('dashboard presentation preserves source values and real navigation', () => {
  it('retains summary values, basis, destinations and source references', () => {
    const data = syntheticOverview('Staff');
    view.data = data;
    const html = renderToStaticMarkup(<DashboardWorkspace roles={['Staff']} today="2026-10-28" />);
    for (const card of data.cards) {
      expect(html).toContain(card.label === 'Visible notices' ? 'Notices' : card.label);
      expect(html).toContain(`<strong>${card.value}</strong>`);
      expect(html).toContain(card.basis);
      expect(html).toContain(`href="${card.href}"`);
    }
    expect(html).toContain('aria-label="Overview filters"');
    expect(html).toContain('aria-label="Follow-up items"');
    expect(html).toContain('Search tasks');
    expect(html).toContain('Overview dates and filters');
    expect(html).not.toContain('Previous items');
    expect(html).not.toContain('Next items');
    expect(html).toContain('SYNTHETIC-REVIEW-001');
    expect(html).toContain('<summary>Source reference</summary>');
  });
  it('withholds stale summaries while an authorized request is loading', () => {
    view.loading = true;
    const html = renderToStaticMarkup(<DashboardWorkspace roles={['Staff']} today="2026-10-28" />);
    expect(html).toContain('Loading authorized sources…');
    expect(html).not.toContain('<strong>12</strong>');
  });
  it('keeps an honest retry error and does not fabricate empty metrics', () => {
    view.data = null;
    view.error = 'Synthetic source unavailable';
    const html = renderToStaticMarkup(<DashboardWorkspace roles={['Staff']} today="2026-10-28" />);
    expect(html).toContain('role="alert"');
    expect(html).toContain('Retry overview');
    expect(html).not.toContain('role-dashboard-metric');
  });
  it('preserves empty grant/exception states and account navigation', () => {
    const data = syntheticOverview('Staff');
    data.cards = [];
    data.exceptions = [];
    data.journeys = [];
    data.total = 0;
    view.data = data;
    const html = renderToStaticMarkup(<DashboardWorkspace roles={['Staff']} today="2026-10-28" />);
    expect(html).not.toContain('role-dashboard-metric');
    expect(html).not.toContain('Search tasks');
    expect(html).toContain('No follow-up items for these dates.');
    expect(html).not.toContain('aria-describedby="dashboard-table-scroll-hint"');
    expect(html).toContain('href="/account"');
  });
});

describe('account presentation reflects the server session without granting authority', () => {
  it('keeps an enrolled but unverified Principal locked without Dashboard continuation', () => {
    const me = syntheticAccount('Principal');
    me.needsMfa = true;
    const html = renderToStaticMarkup(<AccountSecurity initial={me} />);
    expect(html).toContain('Protected access is locked');
    expect(html).toContain('Verify authenticator');
    expect(html).not.toContain('Continue to Dashboard');
    expect(html).not.toContain('MFA is verified');
  });
  it('keeps enrollment available without claiming an unenrolled Principal is verified', () => {
    const me = syntheticAccount('Principal');
    me.needsMfa = true;
    me.mfaEnabled = false;
    const html = renderToStaticMarkup(<AccountSecurity initial={me} />);
    expect(html).toContain('Set up authenticator');
    expect(html).not.toContain('MFA is verified');
    expect(html).not.toContain('Continue to Dashboard');
  });
  for (const role of reviewRoles)
    it(`offers verified ${role} continuation and explicit optional re-verification`, () => {
      const me = syntheticAccount(role);
      const html = renderToStaticMarkup(<AccountSecurity initial={me} />);
      expect(html).toContain('Protected access is unlocked');
      expect(html).toMatch(/href="\/dashboard"[^>]*>Continue to Dashboard<\/a>/);
      expect(html).toContain('MFA is verified for this session');
      expect(html).toContain('Verify again for a sensitive action');
      expect(html).toContain('Use recovery code');
      expect(html).not.toContain('Protected access is locked');
      expect(html).not.toContain(me.csrf);
    });
  it('allows an ordinary unenrolled account without falsely reporting MFA verification', () => {
    const me = syntheticAccount('Student');
    me.mfaEnabled = false;
    const html = renderToStaticMarkup(<AccountSecurity initial={me} />);
    expect(html).toContain('Protected access is unlocked');
    expect(html).toContain('Continue to Dashboard');
    expect(html).not.toContain('MFA is verified');
    expect(html).not.toContain('Verify again for a sensitive action');
  });
});

it('requires real re-verification before offering the dashboard step-up continuation', () => {
  const html = renderToStaticMarkup(
    <AccountSecurity initial={syntheticAccount('Principal')} dashboardStepUp />,
  );
  expect(html).toContain('Your dashboard requested a fresh authenticator code');
  expect(html).not.toContain('Continue to Dashboard');
  expect(html).toContain('Verify again for a sensitive action');
});
