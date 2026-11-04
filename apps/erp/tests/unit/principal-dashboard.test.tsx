import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AnchorHTMLAttributes } from 'react';
import { PrincipalQueues, PrincipalDetails } from '@/components/principal-dashboard';
import { DashboardWorkspace } from '@/components/dashboard-workspace';
import { principalFinance, principalOverview } from '../presentation/principal-fixtures';
const source = vi.hoisted(() => ({ data: null as unknown, loading: false, error: '', query: '' }));
vi.mock('next/link', () => ({
  default: (p: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...p} />,
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams(source.query),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/components/use-domain-view', () => ({
  useDomainView: () => ({
    data: source.data,
    loading: source.loading,
    error: source.error,
    reload: vi.fn(),
  }),
}));
beforeEach(() => {
  source.data = principalOverview();
  source.loading = false;
  source.error = '';
  source.query = '';
});
const render = () =>
  renderToStaticMarkup(<DashboardWorkspace roles={['Principal', 'Teacher']} today="2026-11-03" />);
const summaries = (html: string) =>
  [
    ...html.matchAll(
      /<article class="summary"><h3><a href="([^"]+)">([^<]*)<\/a><\/h3><strong>([^<]*)<\/strong><p>([^<]*)<\/p><\/article>/g,
    ),
  ].map(([, href, label, value, basis]) => [label, value, basis, href]);
const cardsHtml = (cards: ReturnType<typeof principalOverview>['cards']) =>
  renderToStaticMarkup(
    <>
      <PrincipalQueues cards={cards} />
      <PrincipalDetails cards={cards} />
    </>,
  );
describe('Principal presentation conserves server-returned summaries', () => {
  it('represents all 36 historical fixture summaries exactly once without mutating input', () => {
    const cards = principalOverview().cards,
      original = structuredClone(cards),
      html = cardsHtml(cards);
    expect(summaries(html).sort()).toEqual(
      cards.map((c) => [c.label, c.value, c.basis, c.href]).sort(),
    );
    expect(summaries(html)).toHaveLength(36);
    expect(cards).toEqual(original);
    expect(html.match(/class="principal-detail-group"/g)).toHaveLength(6);
    expect(html).not.toContain('principal-detail-group" open');
  });
  it('preserves exact finance strings, signs, zeros and each source basis', () => {
    const cards = principalOverview().cards,
      html = cardsHtml(cards),
      financial = summaries(html).filter((c) => c[0].startsWith('Finance · '));
    expect(financial).toHaveLength(13);
    for (const [key, value] of Object.entries(principalFinance))
      expect(financial.find((c) => c[0] === `Finance · ${key}`)?.slice(1)).toEqual([
        value,
        'Exact posted journal; cash date vs accrual basis shown in Khata',
        '/payroll',
      ]);
  });
  it('keeps six independent queues with no invented aggregate or approval action', () => {
    const cards = principalOverview().cards,
      html = renderToStaticMarkup(<PrincipalQueues cards={cards} />);
    expect(summaries(html)).toHaveLength(6);
    expect(summaries(html).map((c) => c[1])).toEqual(['2', '1', '1', '1', '0', '1']);
    expect(html).toContain('Current operational queues; independent of selected dates.');
    expect(html).not.toMatch(/total pending|approve all|<button/i);
  });
  it('does not fill server-restricted subsets or invent a fixed runtime count', () => {
    const cards = principalOverview('restricted').cards,
      html = cardsHtml(cards);
    expect(summaries(html).sort()).toEqual(
      cards.map((c) => [c.label, c.value, c.basis, c.href]).sort(),
    );
    expect(summaries(html)).toHaveLength(2);
    expect(html).not.toContain('Financial position and movements');
  });
  it('keeps unknown and missing-state cards initially open, including mismatched known destinations', () => {
    const cards = [
      {
        label: 'Pending fee approvals',
        value: 'Not configured',
        basis: 'Unknown returned destination',
        href: '/registry',
      },
      { label: 'Future authorized card', value: '', basis: 'Empty is not zero', href: '/learning' },
    ];
    const html = cardsHtml(cards);
    expect(html).toContain('principal-detail-group" open');
    expect(html).toContain('Other authorized summaries');
    expect(html).not.toContain('Needs attention');
    expect(summaries(html).sort()).toEqual(
      cards.map((c) => [c.label, c.value, c.basis, c.href]).sort(),
    );
  });
  it('retains repeated returned summaries without silently deduplicating them', () => {
    const card = principalOverview().cards[0],
      html = cardsHtml([card, card]);
    expect(summaries(html)).toHaveLength(2);
  });
  it('renders no invented sections or summaries for no grants', () => {
    expect(cardsHtml([])).toBe('');
  });
  it('retains personal attendance, recorded-period meaning and all current communications bases', () => {
    const html = cardsHtml(principalOverview().cards);
    for (const value of [
      'Recorded period rows; missing sessions are not absences',
      'Own recorded employee dates; verification remains separate',
      'Own overlapping requests; pending is not approved leave',
      'Current authorized inbox',
      'Current authorized source list; independent of academic date/section filters',
    ])
      expect(html).toContain(value);
  });
});
describe('Principal-only operational order and unchanged controls', () => {
  it('places queues and records before secondary details and the unchanged tour', () => {
    const html = render(),
      labels = [
        'Principal overview',
        'Your available tasks',
        'Adjust overview filters',
        'Needs attention',
        'Items to review',
        'Overview details',
        'Synthetic demonstration tour',
      ];
    expect(labels.map((label) => html.indexOf(label))).toEqual(
      labels.map((label) => html.indexOf(label)).sort((a, b) => a - b),
    );
    expect(html.match(/>Refresh overview<\/button>/g)).toHaveLength(1);
    expect(html.indexOf('Refresh overview')).toBeLessThan(html.indexOf('Continue your work'));
    expect(html).toContain('Selected role: Principal · Section: All authorized sections');
  });
  it('retains every server task destination and the same exception record order', () => {
    const data = principalOverview(),
      html = render(),
      tasks = html.match(/<section class="dashboard-tasks"[\s\S]*?<\/section>/)?.[0] ?? '';
    expect([...tasks.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).sort()).toEqual(
      [...data.journeys.map((j) => j.href), '/account'].sort(),
    );
    expect([...html.matchAll(/<td>(SYNTHETIC-SOURCE-\d+)<\/td>/g)].map((m) => m[1])).toEqual(
      data.exceptions.map((e) => e.id),
    );
    for (const label of [
      'Assigned role view',
      'From local date',
      'Through local date',
      'Section ID (optional)',
      'Apply overview filters',
      'Search exception label or source ID',
      'Previous exceptions',
      'Next exceptions',
    ])
      expect(html).toContain(label);
  });
  it('does not choose Principal hierarchy from query parameters or the supplied role list', () => {
    const data = principalOverview();
    data.role = 'Teacher';
    source.data = data;
    source.query = 'role=Principal';
    const html = render();
    expect(html).not.toContain('principal-experience');
    expect(html).not.toContain('Adjust overview filters');
    expect(html).not.toContain('Needs attention');
    expect(html).toContain('Teacher overview');
  });
  for (const state of ['loading', 'error'] as const)
    it(`does not fabricate cards or task links during ${state}`, () => {
      source.data = null;
      source.loading = state === 'loading';
      source.error = state === 'error' ? 'Synthetic source error' : '';
      const html = render();
      expect(summaries(html)).toHaveLength(0);
      expect(html).not.toContain('Your available tasks');
      expect(html).toContain(
        state === 'loading' ? 'Loading authorized sources' : 'Synthetic source error',
      );
    });
});
