'use client';

import type { ReactNode } from 'react';
import { pkr } from '@/server/finance/money';
import { WorkspaceIcon } from './workspace-icon';

type Area = { id: string; label: string; icon: string };

export function FinanceAreas<T extends Area>({
  areas,
  active,
  onSelect,
  label,
}: {
  areas: readonly T[];
  active: T['id'];
  onSelect: (id: T['id']) => void;
  label: string;
}) {
  return (
    <nav className="finance-nav" aria-label={label}>
      {areas.map(({ id, label: text, icon }) => (
        <button type="button" key={id} aria-pressed={id === active} onClick={() => onSelect(id)}>
          <WorkspaceIcon href={icon} />
          {text}
        </button>
      ))}
    </nav>
  );
}

export function FinanceDisclosure({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="finance-task">
      <summary>{title}</summary>
      {children}
    </details>
  );
}

export function FinanceMoney({
  entries,
  label,
}: {
  entries: readonly (readonly [string, string])[];
  label?: string;
}) {
  return (
    <dl className="finance-money" aria-label={label}>
      {entries.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{pkr(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

const states: Record<string, string> = {
  PendingVerification: 'Pending verification',
  PolicyPending: 'Policy pending',
  Void: 'Voided',
  VoidCharge: 'Void charge',
  ReverseCredit: 'Reverse credit',
  CancelledCommitment: 'Cancelled commitment',
  ReturnedFunds: 'Returned funds',
  EntryError: 'Entry error',
  NoDeduction: 'No attendance deduction',
  PerAbsentDay: 'Per verified absent day',
};

export function financeLabel(value: string) {
  return states[value] ?? value;
}

export function FinanceBadge({ value }: { value: string }) {
  const positive = ['Approved', 'Paid', 'Ready', 'Verified', 'Balance settled'].includes(value);
  const negative = ['Rejected', 'Reversed', 'Void', 'Overdue'].includes(value);
  return (
    <span
      className={`state-badge state-${positive ? 'positive' : negative ? 'negative' : 'pending'}`}
    >
      {financeLabel(value)}
    </span>
  );
}
