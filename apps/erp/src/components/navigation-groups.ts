// Presentation only: callers supply links after applying the existing current grants.
export interface NavigationLink {
  href: string;
  label: string;
}
export interface NavigationGroup {
  id: string;
  label: string;
  links: NavigationLink[];
}
export function isCurrentRoute(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
const labels: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/reports': 'Reports',
  '/timetable': 'Timetable',
  '/assessments': 'Exams & results',
  '/communications': 'Messages & notices',
};
export function organizeNavigation(
  links: NavigationLink[],
  officeRegistry: boolean,
): NavigationGroup[] {
  const find = (routes: string[]) =>
    routes.flatMap((href) => {
      const link = links.find((l) => l.href === href);
      return link
        ? [
            {
              ...link,
              label:
                href === '/registry'
                  ? officeRegistry
                    ? 'Students, staff & classes'
                    : 'My profile & class'
                  : (labels[href] ?? link.label),
            },
          ]
        : [];
    });
  const people = {
    id: 'people',
    label: officeRegistry ? 'People & attendance' : 'Profile & attendance',
    links: find(['/registry', '/attendance']),
  };
  const academics = {
    id: 'academics',
    label: 'Academics',
    links: find(['/academics', '/timetable', '/learning', '/assessments']),
  };
  const money = find(['/fees', '/payroll']);
  const grouped = [
    { id: 'dashboard', label: 'Dashboard', links: find(['/dashboard']) },
    ...(officeRegistry ? [people, academics] : [academics, people]),
    {
      id: 'finance',
      label: money.length > 1 ? 'Fees & salary' : (money[0]?.label ?? 'Finance'),
      links: money,
    },
    { id: 'reports', label: 'Reports', links: find(['/reports']) },
    { id: 'messages', label: 'Messages & help', links: find(['/communications', '/assistant']) },
    { id: 'account', label: 'Account', links: find(['/account', '/accounts']) },
  ].filter((g) => g.links.length > 0);
  const known = new Set(grouped.flatMap((g) => g.links.map((l) => l.href)));
  const remaining = links.filter((l) => !known.has(l.href));
  return remaining.length
    ? [...grouped, { id: 'other', label: 'Other available pages', links: remaining }]
    : grouped;
}
const taskLabels: Record<string, string> = {
  '/registry': 'View profile and class records',
  '/timetable': 'View timetable',
  '/attendance': 'View attendance and leave',
  '/learning': 'View diary, homework and submissions',
  '/assessments': 'View exams and results',
  '/fees': 'View fees and receipts',
  '/payroll': 'View salary and accounts',
  '/communications': 'Read messages and notices',
  '/reports': 'View reports',
};
export function taskLabel(href: string, fallback: string, officeRegistry = false) {
  const path = href.split(/[?#]/, 1)[0];
  if (path === '/registry')
    return officeRegistry ? 'View students, staff and classes' : 'View my profile and class';
  return taskLabels[path] ?? fallback;
}
