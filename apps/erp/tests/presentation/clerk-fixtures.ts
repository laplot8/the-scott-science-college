// Synthetic in-memory component DTOs only. Never seed a database or grant real authority.
import type { feeView } from '@/server/fees/service';
import { simpleAccount, simpleOverview } from './simple-fixtures';
export const clerkDay = '2026-10-28';
export const clerkStudentId = '00000000-0000-4000-8000-000000000101';
export const clerkOtherId = '00000000-0000-4000-8000-000000000102';
export const clerkChargeId = '00000000-0000-4000-8000-000000000111';
export function clerkAccount() {
  const me = simpleAccount('Clerk');
  me.id = '00000000-0000-4000-8000-000000000100';
  // Explicit authorized synthetic preparation composition, not a role-to-grant inference.
  me.actions = [...me.actions, 'finance.prepare'];
  return me;
}
export function clerkDashboard() {
  return simpleOverview('Clerk');
}
export function clerkRegistry(kind = 'Student') {
  const rows =
    kind === 'Student'
      ? [
          {
            id: clerkStudentId,
            kind: 'Student',
            code: 'DEMO-STUDENT-001',
            name: 'Synthetic Alex Example',
            active: true,
            version: 2,
            source: 'SyntheticLocal',
            userId: '00000000-0000-4000-8000-000000000121',
          },
          {
            id: clerkOtherId,
            kind: 'Student',
            code: 'DEMO-STUDENT-002',
            name: 'Synthetic Alex Example',
            active: true,
            version: 1,
            source: 'SyntheticLocal',
          },
        ]
      : kind === 'GradeSection'
        ? [
            {
              id: '00000000-0000-4000-8000-000000000103',
              kind,
              code: 'DEMO-SECTION',
              name: 'Synthetic Science Group A',
              active: true,
              version: 1,
            },
          ]
        : [];
  return { rows, page: 1, limit: 20, total: rows.length };
}
export function clerkFees(): Awaited<ReturnType<typeof feeView>> {
  const zero = {
    billed: '0',
    voided: '0',
    collected: '0',
    refunded: '0',
    waived: '0',
    outstanding: '0',
    overdue: '0',
  };
  const totals = {
    billed: '120001',
    voided: '20000',
    collected: '50001',
    refunded: '10000',
    waived: '0',
    outstanding: '60000',
    overdue: '60000',
  };
  return {
    syntheticOnly: true,
    office: true,
    catalog: {
      students: { page: 1, total: 2 },
      plans: { page: 1, total: 1 },
      approvals: { page: 1, total: 1 },
    },
    students: [
      { id: clerkStudentId, name: 'Synthetic Alex Example' },
      { id: clerkOtherId, name: 'Synthetic Alex Example' },
    ],
    plans: [
      {
        _id: '00000000-0000-4000-8000-000000000131',
        schoolId: 'synthetic-only',
        version: 1,
        code: 'DEMO-FEE-PLAN',
        name: 'Synthetic approved fee plan',
        start: '2026-01-01',
        end: '2027-01-01',
        components: [{ label: 'Synthetic Tuition', amount: '100001' }],
        syntheticOnly: true,
        paymentsAuthorized: true,
        proposerId: 'synthetic-other-clerk',
        approverId: 'synthetic-independent-principal',
        approvalId: 'synthetic-approved-only',
        createdAt: new Date('2026-01-01T00:00:00Z'),
      },
    ],
    approvals: [
      {
        _id: '00000000-0000-4000-8000-000000000141',
        schoolId: 'synthetic-only',
        version: 1,
        state: 'Pending',
        kind: 'FeeAdjustment',
        payload: {
          studentId: clerkStudentId,
          kind: 'Concession',
          chargeId: clerkChargeId,
          amount: '100',
          reason: 'Synthetic pending proposal, not posted',
        },
        proposerId: clerkAccount().id,
        createdAt: new Date('2026-10-28T00:00:00Z'),
      },
    ],
    accounts: [
      {
        studentId: clerkStudentId,
        name: 'Synthetic Alex Example',
        totals,
        charges: [
          {
            id: clerkChargeId,
            amount: '100001',
            outstanding: '60000',
            date: '2026-10-01',
            due: '2026-10-10',
            period: '2026-10-01',
            planId: '00000000-0000-4000-8000-000000000131',
            voided: false,
          },
          {
            id: '00000000-0000-4000-8000-000000000112',
            amount: '20000',
            outstanding: '0',
            date: '2026-10-01',
            due: '2026-10-10',
            period: '2026-10-01',
            planId: '00000000-0000-4000-8000-000000000131',
            voided: true,
          },
        ],
        entries: [
          { id: clerkChargeId, kind: 'Charge', amount: '100001', date: '2026-10-01' },
          {
            id: '00000000-0000-4000-8000-000000000112',
            kind: 'Charge',
            amount: '20000',
            date: '2026-10-01',
          },
          {
            id: '00000000-0000-4000-8000-000000000151',
            kind: 'Payment',
            amount: '40001',
            date: '2026-10-02',
          },
          {
            id: '00000000-0000-4000-8000-000000000152',
            kind: 'Payment',
            amount: '10000',
            date: '2026-10-03',
          },
          {
            id: '00000000-0000-4000-8000-000000000153',
            kind: 'Refund',
            amount: '10000',
            date: '2026-10-04',
            originalId: '00000000-0000-4000-8000-000000000152',
          },
          {
            id: '00000000-0000-4000-8000-000000000154',
            kind: 'VoidCharge',
            amount: '20000',
            date: '2026-10-04',
            originalId: '00000000-0000-4000-8000-000000000112',
          },
        ],
        receipts: [
          {
            id: '00000000-0000-4000-8000-000000000161',
            number: 'DEMO-RCPT-0001',
            paymentId: '00000000-0000-4000-8000-000000000151',
            reversed: false,
          },
          {
            id: '00000000-0000-4000-8000-000000000162',
            number: 'DEMO-RCPT-0002',
            paymentId: '00000000-0000-4000-8000-000000000152',
            reversed: true,
          },
        ],
      },
      {
        studentId: clerkOtherId,
        name: 'Synthetic Alex Example',
        charges: [],
        entries: [],
        receipts: [],
        totals: zero,
      },
    ],
    totals,
    basis:
      'Due-date charge cohort; collected/refunded are lifetime allocations to this cohort. Gross billed and gross cash are shown separately. No opening balances or unallocated credit. Totals cover only the selected account or displayed student page, not school-wide totals. Synthetic component review only.',
  };
}

export function clerkAccountChoices() {
  return [
    {
      id: '00000000-0000-4000-8000-000000000121',
      name: 'Synthetic linked student account',
      roles: ['Student'],
    },
  ];
}
