import type { Action, RoleName } from '@/server/identity/types';

const dailyRoutes = {
  Principal: ['/registry', '/attendance', '/timetable', '/assessments'],
  Teacher: ['/timetable', '/attendance', '/learning', '/assessments'],
  Student: ['/timetable', '/learning', '/attendance', '/assessments'],
  Clerk: ['/registry', '/fees', '/attendance', '/communications'],
  Staff: ['/attendance', '/payroll', '/communications', '/registry'],
} satisfies Record<RoleName, string[]>;

export function workspaceLinks({
  roles,
  actions,
  needsMfa = false,
}: {
  roles: readonly RoleName[];
  actions: readonly Action[];
  needsMfa?: boolean;
}) {
  const has = (...grants: Action[]) => grants.some((grant) => actions.includes(grant));
  const account = { href: '/account', label: 'My account' };
  if (needsMfa) return { daily: [], more: [account] };

  const principal = roles.includes('Principal');
  const office = has('registry.manage');
  const payrollOffice = has('payroll.office');
  const canManageMarks = has('assessment.write', 'assessment.review', 'assessment.monitor');
  const resultsLabel = canManageMarks
    ? 'Exams & marks'
    : roles.includes('Student')
      ? 'My results'
      : 'Results';
  const modules = [
    {
      href: '/registry',
      label: office ? 'Students & staff' : has('registry.roster') ? 'Class lists' : 'My profile',
      enabled: has('profile.read', 'registry.manage', 'registry.roster'),
    },
    { href: '/timetable', label: 'Timetable', enabled: has('schedule.read') },
    { href: '/attendance', label: 'Attendance & leave', enabled: has('attendance.read') },
    {
      href: '/learning',
      label: has('learning.write') ? 'Diary & homework' : 'Homework & materials',
      enabled: has('learning.read', 'learning.monitor'),
    },
    {
      href: '/assessments',
      label: resultsLabel,
      enabled: has('assessment.read', 'assessment.monitor'),
    },
    { href: '/fees', label: 'Fees & receipts', enabled: !principal && has('fees.read') },
    {
      href: '/payroll',
      label: payrollOffice ? 'Payroll & expenses' : 'My payslips',
      enabled: !principal && has('payroll.office', 'payroll.read'),
    },
    { href: '/communications', label: 'Notices & help', enabled: has('notice.read') },
    { href: '/reports', label: 'Reports', enabled: has('report.read') },
    { href: '/accounts', label: 'User accounts', enabled: has('identity.manage') },
  ]
    .filter(({ enabled }) => enabled)
    .map(({ href, label }) => ({ href, label }));

  const priorities = [
    ...new Set(
      (principal ? ['Principal' as const, ...roles] : roles).flatMap((role) => dailyRoutes[role]),
    ),
  ];
  const preferred = priorities
    .flatMap((href) => modules.filter((link) => link.href === href))
    .slice(0, 4);
  const daily = preferred.length > 0 ? preferred : modules.slice(0, 4);
  const more = modules.filter((link) => !daily.includes(link));
  return { daily, more: [...more, account] };
}
