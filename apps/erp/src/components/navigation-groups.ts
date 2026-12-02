export function isCurrentRoute(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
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
