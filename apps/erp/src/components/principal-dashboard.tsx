import Link from 'next/link';
import type { dashboardView } from '@/server/dashboard/service';
type Card = Awaited<ReturnType<typeof dashboardView>>['cards'][number];

// Presentation taxonomy only. A matching destination is required, and every unknown
// source remains visible. Never infer grants, calculate values or create missing cards.
const queues = new Map([
  ['Pending fee approvals', '/fees'],
  ['Pending salary proposals', '/payroll'],
  ['Payroll with PolicyPending lines', '/payroll'],
  ['Submitted payroll awaiting review', '/payroll'],
  ['Pending expenses', '/payroll'],
  ['Failed internal notifications', '/communications'],
]);
const groups = [
  {
    title: 'Student attendance',
    labels: ['Present', 'Absent', 'Leave', 'NotRecorded'].map(
      (status) => `Student attendance · ${status}`,
    ),
    href: '/attendance',
  },
  {
    title: 'Your attendance and leave',
    labels: [
      ...['Present', 'Absent', 'Leave', 'NotRecorded'].map(
        (status) => `Own attendance · ${status}`,
      ),
      'Own pending leave',
    ],
    href: '/attendance',
  },
  {
    title: 'Academic operations',
    sources: new Map([
      ['Visible learning items', '/learning'],
      ['Effective teaching allocations', '/timetable'],
      ['Unpublished assessments', '/assessments'],
      ['Replacement lectures awaiting delivery or verification', '/payroll'],
    ]),
  },
  {
    title: 'Communications',
    labels: ['Unread internal notifications', 'Visible notices', 'Visible support cases'],
    href: '/communications',
  },
  {
    title: 'Financial position and movements',
    labels: [
      'cashOpening',
      'cashChange',
      'cashClosing',
      'feesCollected',
      'feesRefunded',
      'salaryPaid',
      'expensePaid',
      'expenseRecovered',
      'receivable',
      'payrollPayable',
      'expensePayable',
      'payrollAccrual',
      'expenseAccrual',
    ].map((key) => `Finance · ${key}`),
    href: '/payroll',
  },
  { title: 'Access oversight', labels: ['Denied authorization events'], href: '/accounts' },
];
function groupIndex(card: Card) {
  return groups.findIndex((group) =>
    group.sources
      ? group.sources.get(card.label) === card.href
      : group.labels?.includes(card.label) && group.href === card.href,
  );
}
function isQueue(card: Card) {
  return queues.get(card.label) === card.href;
}
function Summary({ card }: { card: Card }) {
  return (
    <article className="summary">
      <h3>
        <Link href={card.href}>{card.label}</Link>
      </h3>
      <strong>{card.value}</strong>
      <p>{card.basis}</p>
    </article>
  );
}
export function PrincipalQueues({ cards }: { cards: Card[] }) {
  const current = cards.filter(isQueue);
  if (!current.length) return null;
  return (
    <section className="principal-attention" aria-labelledby="principal-attention-heading">
      <h2 id="principal-attention-heading">Needs attention</h2>
      <p>Current operational queues; independent of selected dates.</p>
      <div className="principal-queue-grid">
        {current.map((card, index) => (
          <Summary key={index} card={card} />
        ))}
      </div>
    </section>
  );
}
export function PrincipalDetails({ cards }: { cards: Card[] }) {
  const secondary = cards.filter((card) => !isQueue(card));
  if (!secondary.length) return null;
  const unknown = secondary.filter((card) => groupIndex(card) < 0);
  return (
    <section className="principal-details" aria-labelledby="principal-details-heading">
      <h2 id="principal-details-heading">Overview details</h2>
      <p>
        Expand a section for its authorized summaries. Each source keeps its own scope and basis.
      </p>
      {groups.map((group, index) => {
        const items = secondary.filter((card) => groupIndex(card) === index);
        return (
          items.length > 0 && (
            <details className="principal-detail-group" key={group.title}>
              <summary>{group.title}</summary>
              <div className="dashboard-grid">
                {items.map((card, i) => (
                  <Summary key={i} card={card} />
                ))}
              </div>
            </details>
          )
        );
      })}
      {unknown.length > 0 && (
        <details className="principal-detail-group" open>
          <summary>Other authorized summaries</summary>
          <div className="dashboard-grid">
            {unknown.map((card, i) => (
              <Summary key={i} card={card} />
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
