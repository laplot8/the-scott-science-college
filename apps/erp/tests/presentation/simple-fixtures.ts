// Partial, synthetic component DTOs. Never seed records or authorize real requests.
import { journeys } from '@/server/dashboard/schema';
import { syntheticAccount, syntheticOverview } from './fixtures';
import { teacherAccount, teachingLearning } from './teacher-fixtures';
import type { RoleName } from '@/server/identity/types';
export function simpleAccount(role: RoleName) {
  return role === 'Teacher' ? teacherAccount() : syntheticAccount(role);
}
export function simpleOverview(role: RoleName) {
  const me = simpleAccount(role),
    data = syntheticOverview(role);
  const has = (...actions: string[]) => actions.some((a) => me.actions.some((g) => g === a));
  // Mirror the unchanged server journey selection using its actual catalogue.
  data.journeys = journeys.filter((j) => j.roles.includes(role) && has(j.action));
  data.cards = [];
  const add = (label: string, value: string, href: string) =>
    data.cards.push({
      label,
      value,
      href,
      basis: 'Synthetic component source example; no real college metric.',
    });
  if (has('learning.read', 'learning.monitor')) add('Visible learning items', '2', '/learning');
  if (has('schedule.read') && ['Student', 'Teacher'].includes(role))
    add('Published lessons', '2', '/timetable');
  if (has('attendance.read'))
    add(
      role === 'Student' ? 'Student attendance · Present' : 'Own attendance · Present',
      '0',
      '/attendance',
    );
  if (has('payroll.read') && ['Teacher', 'Staff'].includes(role))
    add('Own approved payslips', '0', '/payroll');
  data.exceptions = data.exceptions.filter((item) =>
    item.href === '/attendance'
      ? has('attendance.read')
      : item.href === '/learning' && has('learning.read', 'learning.monitor'),
  );
  data.total = data.exceptions.length;
  return data;
}

export function simpleLearning() {
  const data = teachingLearning();
  for (const item of data.items) item.state = 'Published';
  data.widgets.today = data.items.filter((item) => item.date === data.today).length;
  data.widgets.deadlines = data.items
    .filter((item) => item.kind === 'Assignment' && item.dueAt)
    .map((item) => ({ id: item._id, title: item.title, dueAt: item.dueAt! }));
  return data;
}
