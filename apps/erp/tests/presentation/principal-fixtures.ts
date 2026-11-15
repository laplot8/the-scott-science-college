// Deterministic component-only DTOs. Never seed records or infer real grants from these fixtures.
import type { dashboardView } from '@/server/dashboard/service';
import { simpleOverview } from './simple-fixtures';
type View = Awaited<ReturnType<typeof dashboardView>>;
export const principalReviewDay = '2026-11-03';
export const principalFinance = {
  cashOpening: 'PKR 1,234,567.89',
  cashChange: 'PKR -1,234.50',
  cashClosing: 'PKR 1,233,333.39',
  feesCollected: 'PKR 20,000.01',
  feesRefunded: 'PKR 200.02',
  salaryPaid: 'PKR 15,000.03',
  expensePaid: 'PKR 6,034.46',
  expenseRecovered: 'PKR 0.00',
  receivable: 'PKR 9,876,543.21',
  payrollPayable: 'PKR 42,000.09',
  expensePayable: 'PKR 600.10',
  payrollAccrual: 'PKR 50,000.11',
  expenseAccrual: 'PKR 6,634.56',
};
export function principalOverview(variant = 'full', query = ''): View {
  const view = simpleOverview('Principal');
  const params = new URLSearchParams(query);
  view.from = params.get('from') ?? principalReviewDay;
  view.to = params.get('to') ?? principalReviewDay;
  view.sectionId = params.get('sectionId') ?? '';
  view.search = params.get('search') ?? '';
  view.page = Number(params.get('page') ?? 1);
  view.cards = [];
  const add = (label: string, value: string, href: string, basis: string) =>
    view.cards.push({ label, value, href, basis });
  add(
    'Replacement lectures awaiting delivery or verification',
    '2',
    '/payroll',
    'Selected dates; assignment alone earns no bonus',
  );
  add('Unread internal notifications', '3', '/communications', 'Current authorized inbox');
  for (const [label, value] of [
    ['Visible notices', '4'],
    ['Visible support cases', '0'],
  ])
    add(
      label,
      value,
      '/communications',
      'Current authorized source list; independent of academic date/section filters',
    );
  add(
    'Visible learning items',
    '12',
    '/learning',
    'Authorized source count within selected date/section filters',
  );
  for (const [status, value] of [
    ['Present', '42'],
    ['Absent', '2'],
    ['Leave', '0'],
    ['NotRecorded', '5'],
  ])
    add(
      `Student attendance · ${status}`,
      value,
      '/attendance',
      'Recorded period rows; missing sessions are not absences',
    );
  for (const [status, value] of [
    ['Present', '1'],
    ['Absent', '0'],
    ['Leave', '0'],
    ['NotRecorded', '0'],
  ])
    add(
      `Own attendance · ${status}`,
      value,
      '/attendance',
      'Own recorded employee dates; verification remains separate',
    );
  add(
    'Own pending leave',
    '0',
    '/attendance',
    'Own overlapping requests; pending is not approved leave',
  );
  add(
    'Effective teaching allocations',
    '7',
    '/timetable',
    'Assignments overlapping selected dates; gaps refer only to this range',
  );
  add('Unpublished assessments', '2', '/assessments', 'Selected local dates, inclusive');
  for (const [label, value, href] of [
    ['Pending fee approvals', '2', '/fees'],
    ['Pending salary proposals', '1', '/payroll'],
    ['Payroll with PolicyPending lines', '1', '/payroll'],
    ['Submitted payroll awaiting review', '1', '/payroll'],
    ['Pending expenses', '0', '/payroll'],
    ['Failed internal notifications', '1', '/communications'],
  ])
    add(label, value, href, 'Current operational queue; independent of selected dates');
  add(
    'Denied authorization events',
    '3',
    '/accounts',
    'Denied checks in selected Karachi dates; aggregate only, no private audit payload',
  );
  for (const [key, value] of Object.entries(principalFinance))
    add(
      `Finance · ${key}`,
      value,
      '/payroll',
      'Exact posted journal; cash date vs accrual basis shown in Khata',
    );
  if (variant === 'restricted') {
    view.cards = view.cards.filter((card) =>
      ['Pending fee approvals', 'Own attendance · Present'].includes(card.label),
    );
    view.journeys = view.journeys.filter((journey) => journey.href === '/fees');
  }
  if (variant === 'unknown')
    view.cards.push({
      label: 'Synthetic future authorized summary with a deliberately long label',
      value: 'Not configured',
      href: '/registry',
      basis: 'Synthetic missing-state source; not a zero count.',
    });
  if (variant === 'empty') {
    view.cards = [];
    view.journeys = [];
  }
  // Alphabetical server-shaped order, paginated independently of card composition.
  const all = Array.from(
    { length: variant === 'empty' || variant === 'restricted' ? 0 : 27 },
    (_, index) => ({
      id: `SYNTHETIC-SOURCE-${String(index + 1).padStart(3, '0')}`,
      label:
        index < 8
          ? 'Assessment awaiting independent review'
          : index < 18
            ? 'Pending fee approvals'
            : 'Submitted payroll awaiting review',
      href: index < 8 ? '/assessments' : index < 18 ? '/fees' : '/payroll',
    }),
  );
  const filtered = all.filter((item) =>
    `${item.label} ${item.id}`.toLowerCase().includes(view.search.toLowerCase()),
  );
  view.total = filtered.length;
  view.exceptions = filtered.slice((view.page - 1) * 25, view.page * 25);
  view.hasNext = view.page * 25 < view.total;
  return view;
}
