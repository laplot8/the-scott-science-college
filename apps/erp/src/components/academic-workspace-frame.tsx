import type { ReactNode } from 'react';
import Link from 'next/link';
import type { Action } from '@/server/identity/types';
import { WorkspaceIcon } from './workspace-icon';

const areas = [
  {
    href: '/timetable',
    icon: '/timetable',
    label: 'Timetable',
    description: 'See the published week by subject, class and lesson time.',
    grants: ['schedule.read'],
  },
  {
    href: '/registry?view=classes',
    icon: '/registry',
    label: 'Classes & subjects',
    description: 'Find authorized classes, sections, subjects and rosters.',
    grants: ['registry.manage', 'registry.roster'],
  },
  {
    href: '/learning',
    icon: '/learning',
    label: 'Learning & homework',
    description: 'Open the subject diary, assignments and learning materials.',
    grants: ['learning.read', 'learning.monitor'],
  },
  {
    href: '/assessments',
    icon: '/assessments',
    label: 'Assessments & results',
    description: 'Find assessments and the results available to your role.',
    grants: ['assessment.read', 'assessment.monitor'],
  },
] satisfies { href: string; icon: string; label: string; description: string; grants: Action[] }[];

export const academicReadActions = areas.flatMap(({ grants }) => grants);

export function academicAreas(actions: readonly string[]) {
  return areas.filter(({ grants }) => grants.some((grant) => actions.includes(grant)));
}

export function AcademicWorkspaceFrame({
  actions,
  current,
  children,
}: {
  actions: readonly string[];
  current: string;
  children: ReactNode;
}) {
  const visible = academicAreas(actions);
  return (
    <div className="academic-premium">
      {visible.length > 0 && (
        <nav className="academic-nav no-print" aria-label="Academic workspaces">
          <Link href="/academics" aria-current={current === '/academics' ? 'page' : undefined}>
            Overview
          </Link>
          {visible.map(({ href, label }) => (
            <Link href={href} key={href} aria-current={current === href ? 'page' : undefined}>
              {label}
            </Link>
          ))}
        </nav>
      )}
      {children}
    </div>
  );
}

export function AcademicOverview({ actions }: { actions: readonly string[] }) {
  const available = academicAreas(actions);
  return (
    <section aria-labelledby="academic-areas-title">
      <div className="academic-overview-heading">
        <h2 id="academic-areas-title">Academic workspaces</h2>
        <p>Open a workspace available to your account.</p>
      </div>
      <div className="academic-area-grid">
        {available.map(({ href, icon, label, description }) => (
          <Link className="academic-area" href={href} key={href}>
            <span className="academic-area-icon">
              <WorkspaceIcon href={icon} />
            </span>
            <strong>{label}</strong>
            <span>{description}</span>
            <span className="academic-area-action" aria-hidden="true">
              Open workspace <span>→</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
