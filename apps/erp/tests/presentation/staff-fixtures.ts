// Synthetic component DTOs only; never seed records, authorize real access or publish staff facts.
import type { attendanceView } from '@/server/attendance/service';
import type { payrollView } from '@/server/payroll/service';
import type { communicationView } from '@/server/communications/service';
import { simpleAccount, simpleOverview } from './simple-fixtures';
export const staffDay = '2026-10-28';
export const staffUserId = '00000000-0000-4000-8000-000000000201';
export const staffPersonId = '00000000-0000-4000-8000-000000000202';
export function staffAccount() {
  const me = simpleAccount('Staff');
  me.id = staffUserId;
  me.displayName = 'Synthetic Taylor Staff Example';
  me.actions = [
    ...me.actions,
    'registry.read',
    'leave.request',
    'ticket.read',
    'ticket.create',
    'ticket.reply',
  ];
  return me;
}
export function staffRegistry(kind = 'Staff') {
  return {
    rows:
      kind === 'Staff'
        ? [
            {
              id: staffPersonId,
              kind: 'Staff',
              code: 'DEMO-STAFF-001',
              name: 'Synthetic Taylor Staff Example',
              active: true,
            },
          ]
        : [],
    total: kind === 'Staff' ? 1 : 0,
    page: 1,
    limit: 20,
  };
}
export function staffAttendance(): Awaited<ReturnType<typeof attendanceView>> {
  return {
    policy: null,
    people: [{ id: staffPersonId, kind: 'Staff', name: 'Synthetic Taylor Staff Example' }],
    employeeChoices: [],
    lessons: [],
    sessions: [],
    studentRows: [],
    corrections: [],
    events: [],
    employeeCorrections: [],
    employees: (['Present', 'Absent', 'Leave', 'NotRecorded'] as const).map((status, i) => ({
      _id: `00000000-0000-4000-8000-00000000021${i}`,
      schoolId: 'synthetic-component-only',
      personId: staffPersonId,
      ownerId: staffUserId,
      kind: 'Staff',
      date: `2026-10-${27 - i}`,
      status,
      state: i === 3 ? 'PendingVerification' : 'Verified',
      version: 1,
      submittedBy: 'synthetic-office-only',
      createdAt: new Date('2026-10-28T03:00:00Z'),
    })),
    leaves: [
      {
        _id: '00000000-0000-4000-8000-000000000220',
        schoolId: 'synthetic-component-only',
        personId: staffPersonId,
        personKind: 'Staff',
        ownerId: staffUserId,
        start: '2026-10-29',
        end: '2026-10-30',
        state: 'Pending',
        version: 1,
        createdAt: new Date('2026-10-28T03:00:00Z'),
        reason: 'Synthetic personal leave request for component review.',
        evidence: 'Synthetic supporting note; not real personal information.',
      },
    ],
  };
}
export function staffPayroll(): Awaited<ReturnType<typeof payrollView>> {
  return {
    syntheticOnly: true,
    office: false,
    employeePage: 1,
    employeeSearch: '',
    peopleTotal: 0,
    peopleHasNext: false,
    people: [],
    runs: [],
    contracts: [],
    proposals: [],
    lines: (
      [
        ['2026-09-01', '2026-10-01', 'Unpaid'],
        ['2026-08-01', '2026-09-01', 'Paid'],
      ] as const
    ).map(([start, end, paymentStatus], i) => ({
      _id: `00000000-0000-4000-8000-00000000023${i}`,
      schoolId: 'synthetic-component-only',
      runId: `00000000-0000-4000-8000-00000000024${i}`,
      periodId: `00000000-0000-4000-8000-00000000025${i}`,
      personId: staffPersonId,
      ownerId: staffUserId,
      name: 'Synthetic Taylor Staff Example',
      status: 'Ready',
      blockers: [],
      contractId: '00000000-0000-4000-8000-000000000260',
      contractVersion: 2,
      base: '5000000',
      allowances: '100000',
      deductions: '50000',
      extraBonus: '0',
      adjustments: '-10000',
      total: '5040000',
      attendance: [
        {
          id: '00000000-0000-4000-8000-000000000270',
          version: 1,
          date: start,
          status: 'Present',
          verifiedBy: 'synthetic-independent-verifier',
        },
      ],
      workDates: [start],
      extraIds: [],
      adjustmentIds: ['00000000-0000-4000-8000-000000000280'],
      sourceHash: '0'.repeat(64),
      start,
      end,
      approvedBy: 'synthetic-independent-principal',
      approvedAt: new Date(end + 'T03:00:00Z'),
      paymentStatus,
    })),
  };
}
export function staffMessages(): Awaited<ReturnType<typeof communicationView>> {
  return {
    today: staffDay,
    notices: [
      {
        _id: '00000000-0000-4000-8000-000000000290',
        schoolId: 'synthetic-component-only',
        version: 1,
        title: 'Synthetic staff notice',
        body: 'Synthetic notice content for a private Staff component review. No real institutional announcement.',
        start: '2026-10-28',
        end: '2026-11-01',
        state: 'Published',
        audience: undefined,
        authorId: undefined,
        reviewerId: undefined,
        createdAt: '2026-10-28T03:00:00Z',
        updatedAt: '2026-10-28T03:00:00Z',
        publishedAt: '2026-10-28T03:00:00Z',
        canEdit: false,
        canTransition: false,
        canReview: false,
        files: [],
      },
    ],
    tickets: [
      {
        _id: '00000000-0000-4000-8000-000000000291',
        schoolId: 'synthetic-component-only',
        version: 1,
        reference: 'DEMO-CASE-STAFF-001',
        category: 'Technical',
        title: 'Synthetic own support request',
        body: 'Synthetic private request for component review only.',
        state: 'Open',
        routing: 'Assigned',
        reporterId: undefined,
        assigneeIds: undefined,
        createdAt: '2026-10-28T04:00:00Z',
        updatedAt: '2026-10-28T05:00:00Z',
        reporter: true,
        handler: false,
        canTriage: false,
        participant: true,
        messages: [
          {
            id: '00000000-0000-4000-8000-000000000292',
            text: 'Synthetic thread update from the assigned handler.',
            visibility: 'Public',
            author: 'Assigned handler',
            createdAt: '2026-10-28T05:00:00Z',
          },
        ],
        files: [],
      },
    ],
    ticketPage: 1,
    ticketTotal: 1,
    ticketHasNext: false,
    assignments: [],
    individuals: [],
    accounts: [],
    references: [],
    handlers: [],
    bindings: [],
    jobs: [],
  };
}
export function staffDashboard() {
  const d = simpleOverview('Staff');
  const card = d.cards.find((c) => c.href === '/payroll');
  if (card) card.value = String(staffPayroll().lines.length);
  return d;
}
