// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const source = vi.hoisted(() => ({ hub: vi.fn(), setting: vi.fn() }));
vi.mock('@/repositories/programs', () => ({
  getProgramHub: source.hub,
  academicsSettingSchema: {},
}));
vi.mock('@/repositories/public-site', () => ({ approvedSetting: source.setting }));
vi.mock('@/lib/seo', () => ({ pageMetadata: () => ({}), collectionMetadata: () => ({}) }));
vi.mock('@/lib/env', () => ({ env: () => ({ APP_URL: 'http://127.0.0.1:4640' }) }));
vi.mock('@/components/sections/reactive-collection', () => ({
  ReactiveCollection: ({
    children,
    summary,
    paginationFocusTargetId,
  }: {
    children: ReactNode;
    summary: string;
    paginationFocusTargetId?: string;
  }) => (
    <div data-pagination-target={paginationFocusTargetId}>
      <p className="collection-status" role="status">
        {summary}
      </p>
      {children}
    </div>
  ),
}));
import Academics from '@/app/(site)/academics/page';
function hub(total = 12, page = 1, limit = 500) {
  return {
    items: Array.from(
      { length: Math.min(limit, Math.max(0, total - (page - 1) * limit)) },
      (_, i) => ({
        title: `ISOLATED TEST program ${(page - 1) * limit + i + 1}`,
        slug: `isolated-program-${(page - 1) * limit + i + 1}`,
        category: 'intermediate',
        summary: 'ISOLATED TEST: source-approved short introduction.',
      }),
    ),
    categories: [{ value: 'intermediate', label: 'Intermediate' }],
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    limit,
  };
}
async function show(query: Record<string, string> = {}) {
  return render(await Academics({ searchParams: Promise.resolve(query) }));
}
function summary() {
  return document.querySelector('.collection-status')?.textContent;
}
beforeEach(() => {
  source.hub.mockReset().mockResolvedValue(hub());
  source.setting.mockReset().mockResolvedValue(null);
});
afterEach(cleanup);
const legacyQueries: Record<string, string>[] = [{}, { page: '2' }, { page: '1000', limit: '1' }];
it.each(legacyQueries)(
  'shows the complete catalogue with legacy URL parameters %j',
  async (query) => {
    const { container } = await show(query);
    expect(source.hub).toHaveBeenCalledWith({ q: '', category: '', page: 1, limit: 500 });
    expect(summary()).toBe('Showing all 12 programs');
    expect(container.querySelector('#program-results-summary')?.textContent).toBe(summary());
    expect(container.querySelectorAll('.academic-card')).toHaveLength(12);
    expect(container.querySelector('.pagination')).toBeNull();
    const heading = screen.getByRole('heading', { name: 'Explore programs' });
    expect(heading.getAttribute('tabindex')).toBe('-1');
    expect(heading.getAttribute('aria-describedby')).toBe('program-results-summary');
    expect(container.querySelector('[data-pagination-target]')).toBeNull();
    expect(container.querySelector('input[name=limit], input[name=page]')).toBeNull();
    for (const link of container.querySelectorAll<HTMLAnchorElement>('.category-tabs a')) {
      const url = new URL(link.href);
      expect(url.searchParams.has('page')).toBe(false);
      expect(url.searchParams.has('limit')).toBe(false);
    }
  },
);
it('reports the actual filtered singular result and retains its URL controls', async () => {
  source.hub.mockResolvedValue(hub(1));
  await show({ q: 'subject', category: 'intermediate' });
  expect(summary()).toBe('Showing all 1 program');
  expect(source.hub).toHaveBeenCalledWith({
    q: 'subject',
    category: 'intermediate',
    page: 1,
    limit: 500,
  });
  expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('subject');
  expect(screen.getByRole('link', { name: 'Intermediate' }).getAttribute('aria-current')).toBe(
    'page',
  );
  expect(screen.getByRole('link', { name: 'Clear filters' }).getAttribute('href')).toBe(
    '/academics',
  );
});
const invalidQueries: Record<string, string>[] = [
  { category: 'invalid' },
  { page: '0' },
  { limit: '500' },
];
it.each(invalidQueries)(
  'does not count fallback records as results of invalid filters %j',
  async (query) => {
    const { container } = await show(query);
    expect(summary()).toBe('These program filters are not valid.');
    expect(container.querySelector('#program-results-summary')?.textContent).toBe(summary());
    expect(container.querySelector('.academic-card')).toBeNull();
    expect(container.textContent).not.toContain('12 programs');
    expect(screen.getByRole('alert').textContent).toContain('Reset program filters');
    expect(source.hub).toHaveBeenCalledWith(expect.objectContaining({ category: '', q: '' }));
  },
);
it.each([30, 500])(
  'shows all %s source-selected test records without a nine or 24 item cap',
  async (total) => {
    source.hub.mockResolvedValue(hub(total));
    const { container } = await show({ limit: '1' });
    expect(container.querySelectorAll('.academic-card')).toHaveLength(total);
    expect(summary()).toBe(`Showing all ${total} programs`);
    expect(source.hub).toHaveBeenCalledWith(expect.objectContaining({ page: 1, limit: 500 }));
    expect(container.querySelector('.pagination')).toBeNull();
  },
);
it('uses unavailable recovery rather than claiming a truncated listing is complete', async () => {
  source.hub.mockResolvedValue(hub(12, 1, 9));
  const { container } = await show();
  expect(summary()).toBe('Program information is temporarily unavailable.');
  expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  expect(container.querySelector('.academic-card')).toBeNull();
  expect(container.textContent).not.toContain('Showing all');
});
it('distinguishes zero search matches from unreviewed current offerings', async () => {
  source.hub.mockResolvedValue(hub(0));
  const view = await show({ q: 'unmatched' });
  expect(summary()).toBe('0 programs match your search');
  expect(screen.getByRole('heading', { name: 'No programs match your search.' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'View all programs' }).getAttribute('href')).toBe(
    '/academics',
  );
  view.unmount();
  await show();
  expect(summary()).toBe('Current program details are being reviewed.');
  expect(screen.getByRole('link', { name: 'Ask about a program' }).getAttribute('href')).toBe(
    '/contact?category=programs',
  );
});
it('preserves unavailable recovery without announcing an absence of programs', async () => {
  source.hub.mockRejectedValue(new Error('ISOLATED TEST unavailable'));
  const { container } = await show();
  expect(summary()).toBe('Program information is temporarily unavailable.');
  expect(
    screen.getByRole('heading', { name: 'Program information is temporarily unavailable' }),
  ).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  expect(container.textContent).not.toContain('0 programs');
  expect(container.querySelector('.academic-card')).toBeNull();
});
it('retains image-free informational cards, real destinations and native GET semantics', async () => {
  const { container } = await show();
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Academics & programs');
  expect(container.textContent).not.toContain('Programs · Subjects · Your next step');
  expect(screen.getByRole('link', { name: 'Talk to the college' }).getAttribute('href')).toBe(
    '/contact?category=programs',
  );
  expect(screen.getByRole('link', { name: 'Ask about admissions' }).getAttribute('href')).toBe(
    '/contact?category=admissions',
  );
  const form = container.querySelector('form')!;
  expect(form.getAttribute('method')).toBe('get');
  expect(form.getAttribute('action')).toBe('/academics');
  expect(screen.getByRole('button', { name: 'Search' }).getAttribute('type')).toBe('submit');
  expect(container.querySelector('.category-tabs [role=tab]')).toBeNull();
  expect(container.querySelector('.academic-card img')).toBeNull();
  expect(container.querySelector('.academic-card')?.tagName).toBe('ARTICLE');
  expect(container.querySelector('.academic-card a')?.getAttribute('href')).toBe(
    '/contact?program=isolated-program-1#inquiry',
  );
  for (const link of [
    screen.getByRole('link', { name: 'Talk to the college' }),
    screen.getByRole('link', { name: 'Ask about admissions' }),
  ])
    expect(link.className).toContain('button-institutional');
});
