import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AnchorHTMLAttributes } from 'react';
import { RegistryWorkspace } from '@/components/registry-workspace';

const source = vi.hoisted(() => ({
  params: new URLSearchParams(),
  view: vi.fn((area: string, path: string, enabled = true) => ({
    data:
      area === 'registry' && path.startsWith('records?') && enabled
        ? {
            total: 1,
            page: 1,
            limit: 20,
            rows: [
              {
                id: 'synthetic-record-reference',
                kind: 'Student',
                code: 'DEMO-STUDENT-1',
                name: 'Synthetic Directory Student',
                active: true,
                version: 1,
              },
            ],
          }
        : null,
    loading: false,
    error: '',
    reload: vi.fn(),
  })),
}));
vi.mock('next/link', () => ({
  default: ({
    prefetch,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { prefetch?: boolean }) => (
    <a {...props} data-prefetch={prefetch ? 'yes' : undefined} />
  ),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => source.params,
  usePathname: () => '/registry',
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/components/use-domain-view', () => ({ useDomainView: source.view }));

const render = (
  manage: boolean,
  guardian: boolean,
  rosterAllowed: boolean,
  ownKind?: 'Teacher' | 'Student',
) =>
  renderToStaticMarkup(
    <RegistryWorkspace
      csrf="synthetic"
      manage={manage}
      guardian={guardian}
      rosterAllowed={rosterAllowed}
      ownKind={ownKind}
      canCheckFeeStatus={manage}
    />,
  );

beforeEach(() => {
  vi.clearAllMocks();
  source.params = new URLSearchParams();
});

describe('Registry views and protected presentation', () => {
  it('opens the directory with one search form, short row actions and no protected tool request', () => {
    const html = render(true, true, true);
    expect(html).toContain('Student directory');
    expect(html).toContain('Synthetic Directory Student');
    expect(html).toContain('Add student');
    for (const action of ['View', 'Edit', 'History']) expect(html).toContain(`>${action}</button>`);
    expect(html.match(/<form\b/g)).toHaveLength(1);
    expect(html).not.toContain('Read protected contacts');
    expect(html).not.toContain('Check fee status');
    expect(source.view.mock.calls.filter(([, , enabled]) => enabled)).toEqual([
      ['registry', 'records?kind=Student&q=&page=1&active=true', true],
    ]);
  });

  it('fails closed when an own-profile user requests an administrative view', () => {
    source.params = new URLSearchParams('view=guardians');
    const html = render(false, false, false, 'Student');
    expect(html).toContain('My registry profile');
    expect(html).not.toMatch(/Guardian contact|Add student|>Edit<|>History<|CSV tools/);
    expect(source.view).toHaveBeenCalledWith('registry', 'guardians/', false);
  });

  it('offers a Teacher the allocation-scoped roster instead of management forms', () => {
    source.params = new URLSearchParams('view=classes');
    const html = render(false, false, true, 'Teacher');
    expect(html).toContain('Class roster');
    expect(html).toContain('Allocated section');
    expect(html).toContain('Allocated subject');
    expect(html).not.toMatch(/Add student|Allocate a teacher|Guardian contact|CSV tools/);
    expect(source.view).toHaveBeenCalledWith('registry', 'allocations', true);
    expect(source.view).toHaveBeenCalledWith('registry', 'roster?', false);
  });
});
