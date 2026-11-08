import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AnchorHTMLAttributes } from 'react';
import { organizeNavigation, isCurrentRoute, taskLabel } from '@/components/navigation-groups';
import { SessionNavigation } from '@/components/workspace-navigation';
import { Field } from '@/components/domain-forms';
import { simpleAccount, simpleOverview, simpleLearning } from '../presentation/simple-fixtures';
import { journeys } from '@/server/dashboard/schema';
import { syntheticAccount, reviewRoles } from '../presentation/fixtures';
const location = vi.hoisted(() => ({ pathname: '/dashboard' }));
vi.mock('next/navigation', () => ({
  usePathname: () => location.pathname,
  useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('next/link', () => ({
  default: (p: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...p} />,
}));
const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
describe('navigation respects grants and Principal presentation limits', () => {
  for (const role of reviewRoles)
    it(`keeps permitted ${role} routes across grant combinations`, () => {
      const available = syntheticAccount('Principal').actions.concat(
        syntheticAccount('Teacher').actions,
        syntheticAccount('Student').actions,
      );
      for (let sample = 0; sample < 24; sample++) {
        const me = syntheticAccount(role);
        me.actions = [...new Set(available.filter((_, i) => (i + sample) % 5 < sample % 5))];
        me.needsMfa = sample % 2 === 0;
        const has = (...keys: string[]) => keys.some((k) => me.actions.some((a) => a === k));
        const principal = role === 'Principal';
        const expected = [
          '/dashboard',
          '/account',
          ...(!principal && !me.needsMfa ? ['/assistant'] : []),
          ...(has('report.read') ? ['/reports'] : []),
          ...(has('profile.read', 'registry.manage', 'registry.roster') ? ['/registry'] : []),
          ...(has(
            'schedule.read',
            'registry.manage',
            'registry.roster',
            'learning.read',
            'learning.monitor',
            'assessment.read',
            'assessment.monitor',
          )
            ? ['/academics']
            : []),
          ...(has('schedule.read') ? ['/timetable'] : []),
          ...(has('attendance.read') ? ['/attendance'] : []),
          ...(has('learning.read', 'learning.monitor') ? ['/learning'] : []),
          ...(has('assessment.read', 'assessment.monitor') ? ['/assessments'] : []),
          ...(has('notice.read') ? ['/communications'] : []),
          ...(!principal && has('fees.read') ? ['/fees'] : []),
          ...(!principal && has('payroll.office', 'payroll.read') ? ['/payroll'] : []),
          ...(has('identity.manage') ? ['/accounts'] : []),
        ];
        const actual = hrefs(renderToStaticMarkup(<SessionNavigation me={me} />));
        expect(actual.sort()).toEqual(expected.sort());
        expect(new Set(actual).size).toBe(actual.length);
      }
    });
  it('opens only the active containing group on the first render, including nested routes', () => {
    location.pathname = '/learning/retained';
    const html = renderToStaticMarkup(<SessionNavigation me={syntheticAccount('Student')} />);
    expect(html.match(/open=""/g)).toHaveLength(1);
    expect(html).toContain('open="" data-current="true"');
    expect(html).toContain('Diary &amp; homework');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('Contains current page');
    location.pathname = '/dashboard';
  });
  it('keeps Dashboard directly reachable without an expansion step', () => {
    const html = renderToStaticMarkup(<SessionNavigation me={syntheticAccount('Student')} />);
    expect(html.match(/open=""/g)).toBeNull();
    expect(html).toContain('href="/dashboard" aria-current="page"');
    expect(html).toContain('navigation-single');
  });
  it('does not confuse similar route prefixes with an active child', () => {
    expect(isCurrentRoute('/learning-old', '/learning')).toBe(false);
    expect(isCurrentRoute('/assistant/session', '/assistant')).toBe(true);
  });
  it('never inserts or drops an unknown caller-authorized destination', () => {
    const links = [
      { href: '/dashboard', label: 'Overview' },
      { href: '/existing-extra', label: 'Existing permitted page' },
    ];
    const groups = organizeNavigation(links, false);
    expect(groups.flatMap((g) => g.links.map((l) => l.href)).sort()).toEqual(
      links.map((l) => l.href).sort(),
    );
    expect(groups.every((g) => g.links.length > 0)).toBe(true);
  });
  it('uses grant-derived office labels and does not imply salary access for fees alone', () => {
    const links = [
      { href: '/registry', label: 'Academic registry' },
      { href: '/fees', label: 'Fees & receipts' },
    ];
    expect(organizeNavigation(links, true)[0].links[0].label).toBe('Students, staff & classes');
    expect(organizeNavigation(links, false)[0].links[0].label).toBe('My profile & class');
    expect(organizeNavigation(links, false).find((g) => g.id === 'finance')?.label).toBe(
      'Fees & receipts',
    );
  });
  it('keeps helpful action text separate from unchanged destinations', () => {
    expect(taskLabel('/timetable?start=2026-10-28', 'Open')).toBe('View timetable');
    expect(taskLabel('/original-custom', 'Original action')).toBe('Original action');
  });
});
describe('visible required markers preserve native field semantics', () => {
  it('marks a required input without changing its name, value or required attribute', () => {
    const html = renderToStaticMarkup(
      <Field name="reason" label="Reason" required defaultValue="Synthetic review" />,
    );
    expect(html).toContain('class="field-required" aria-hidden="true"');
    expect(html).toContain('(required)');
    expect(html).toContain('>Reason</label>');
    expect(html).toContain('required=""');
    expect(html).toContain('name="reason"');
    expect(html).toContain('value="Synthetic review"');
  });
  it('recognizes required select and textarea children without changing their validation', () => {
    for (const child of [
      <select key="select" name="source" required>
        <option>Existing value</option>
      </select>,
      <textarea key="text" name="source" required minLength={8} />,
    ]) {
      const html = renderToStaticMarkup(
        <Field name="source" label="Source">
          {child}
        </Field>,
      );
      expect(html).toContain('(required)');
      expect(html).toContain('required=""');
    }
  });
  it('reflects the native child validation rather than unused wrapper props', () => {
    const html = renderToStaticMarkup(
      <Field name="source" label="Source" required>
        <select name="source">
          <option>Existing value</option>
        </select>
      </Field>,
    );
    expect(html).not.toContain('(required)');
    expect(html).not.toContain('required=""');
  });
  it('does not mark optional fields as required', () => {
    expect(renderToStaticMarkup(<Field name="search" label="Search" />)).not.toContain(
      '(required)',
    );
  });
});

describe('synthetic usability fixtures follow the actual server catalogue and grants', () => {
  it('uses exactly the server role/action journey filter for every composition', () => {
    for (const role of reviewRoles) {
      const me = simpleAccount(role);
      expect(simpleOverview(role).journeys).toEqual(
        journeys.filter((j) => j.roles.includes(role) && me.actions.includes(j.action)),
      );
      const learning = simpleLearning();
      expect(
        learning.widgets.deadlines.every((deadline) =>
          learning.items.some(
            (item) =>
              item._id === deadline.id &&
              item.kind === 'Assignment' &&
              item.state === 'Published' &&
              item.title === deadline.title,
          ),
        ),
      ).toBe(true);
    }
  });
  it('does not put timetable or learning destinations in the Staff sample', () => {
    const data = simpleOverview('Staff');
    const hrefs = [...data.journeys, ...data.cards, ...data.exceptions].map((v) => v.href);
    expect(hrefs).not.toContain('/timetable');
    expect(hrefs).not.toContain('/learning');
    expect(hrefs).toContain('/attendance');
    expect(hrefs).toContain('/payroll');
  });
});
