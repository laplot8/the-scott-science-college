import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AnchorHTMLAttributes } from 'react';
import {
  StaffProfile,
  StaffEmployeeHistory,
  StaffPayslip,
  staffSelfService,
  staffTaskLabel,
} from '@/components/staff-presentation';
import { DashboardWorkspace } from '@/components/dashboard-workspace';
import { RegistryWorkspace } from '@/components/registry-workspace';
import { AttendanceWorkspace } from '@/components/attendance-workspace';
import { PayrollWorkspace } from '@/components/payroll-workspace';
import { CommunicationWorkspace } from '@/components/communication-workspace';
import { pkr } from '@/server/finance/money';
import {
  staffAccount,
  staffAttendance,
  staffPayroll,
  staffMessages,
  staffRegistry,
  staffUserId,
  staffPersonId,
  staffDashboard,
  staffDay,
} from '../presentation/staff-fixtures';
const source = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  loading: false,
  error: '',
  reads: [] as { area: string; path: string; enabled: boolean }[],
  query: '',
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/registry',
  useSearchParams: () => new URLSearchParams(source.query),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock('next/link', () => ({
  default: ({
    prefetch: _prefetch,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { prefetch?: boolean }) => {
    void _prefetch;
    return <a {...props} />;
  },
}));
vi.mock('@/components/use-domain-view', () => ({
  useDomainView: (area: string, path: string, enabled = true) => {
    source.reads.push({ area, path, enabled });
    return {
      data: enabled ? source.data[area] : null,
      loading: enabled && source.loading,
      error: source.error,
      reload: vi.fn(),
    };
  },
}));
const html = (node: React.ReactNode) => renderToStaticMarkup(node);
function reset() {
  source.data = {};
  source.loading = false;
  source.error = '';
  source.reads = [];
  source.query = '';
}
describe('Staff self-service uses existing grants and source routes', () => {
  it('never enables own presentation just from a Staff role label', () => {
    for (const area of ['attendance', 'salary', 'messages'] as const)
      expect(staffSelfService([], area)).toBe(false);
  });
  it('keeps elevated/mixed-grant sessions in their original presentation', () => {
    for (const [area, action] of [
      ['attendance', 'attendance.monitor'],
      ['attendance', 'leave.review'],
      ['salary', 'payroll.office'],
      ['salary', 'finance.summary'],
      ['messages', 'notice.write'],
      ['messages', 'ticket.handle'],
    ] as const)
      expect(staffSelfService([...staffAccount().actions, action], area)).toBe(false);
  });
  it('keeps exactly the server-filtered journeys and account link while clarifying Staff labels', () => {
    reset();
    const data = staffDashboard();
    source.data = { dashboard: data };
    const markup = html(
      <DashboardWorkspace roles={['Staff']} actions={staffAccount().actions} today={staffDay} />,
    );
    const tasks = markup.match(/<section class="dashboard-tasks"[\s\S]*?<\/section>/)?.[0] ?? '';
    const links = [...tasks.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    expect(links.sort()).toEqual([...data.journeys.map((j) => j.href), '/account'].sort());
    for (const label of ['My profile', 'Attendance &amp; leave', 'Payslips', 'Notices'])
      expect(tasks).toContain(label);
    expect(tasks).not.toContain('/fees');
    expect(staffTaskLabel('/unknown-source', 'Original')).toBe('Original');
  });
  it('defaults only read-only Staff profiles to the existing Staff query and preserves explicit selections', () => {
    reset();
    source.data = { registry: staffRegistry() };
    const markup = html(
      <RegistryWorkspace
        csrf="synthetic-only"
        manage={false}
        guardian={false}
        rosterAllowed={false}
        staffPresentation
      />,
    );
    expect(source.reads.some((r) => r.path.includes('kind=Staff'))).toBe(true);
    expect(markup).toContain('Read-only profile');
    expect(markup).toContain(staffPersonId);
    expect(markup).not.toContain('Create record');
    expect(markup).not.toContain('Save record');
    source.query = 'kind=Teacher';
    source.reads = [];
    html(
      <RegistryWorkspace
        csrf="synthetic-only"
        manage={false}
        guardian={false}
        rosterAllowed={false}
        staffPresentation
      />,
    );
    expect(source.reads.some((r) => r.path.includes('kind=Teacher'))).toBe(true);
  });
  it('preserves non-Staff default kind and the full authorized profile fields without inventing hidden details', () => {
    reset();
    source.data = { registry: staffRegistry() };
    html(
      <RegistryWorkspace
        csrf="synthetic-only"
        manage={false}
        guardian={false}
        rosterAllowed={false}
      />,
    );
    expect(source.reads.some((r) => r.path.includes('kind=Student'))).toBe(true);
    const markup = html(<StaffProfile record={staffRegistry().rows[0]} />);
    for (const value of [
      'DEMO-STAFF-001',
      staffPersonId,
      'Synthetic Taylor Staff Example',
      'Active',
    ])
      expect(markup).toContain(value);
    expect(markup).not.toContain('Verified');
    expect(markup).not.toContain('Job title');
  });
});
describe('Staff attendance and leave retain exact status and ownership meaning', () => {
  it('shows all four actual statuses, separates verification, and never invents Late', () => {
    const markup = html(<StaffEmployeeHistory data={staffAttendance()} userId={staffUserId} />);
    for (const value of [
      'Present',
      'Absent',
      'Leave',
      'Not recorded',
      'Pending verification',
      'Verified',
    ])
      expect(markup).toContain(value);
    expect(markup).not.toContain('Late');
    for (const row of staffAttendance().employees) expect(markup).toContain(row._id);
  });
  it('withholds another employee attendance/correction payload in the self-service renderer', () => {
    const data = staffAttendance();
    data.employees[0].ownerId = 'other';
    data.employees[0]._id = 'SYNTHETIC-OTHER-EMPLOYEE';
    const markup = html(<StaffEmployeeHistory data={data} userId={staffUserId} />);
    expect(markup).not.toContain('SYNTHETIC-OTHER-EMPLOYEE');
  });
  it('does not call an empty own history absent', () => {
    const data = staffAttendance();
    data.employees = [];
    const markup = html(<StaffEmployeeHistory data={data} userId={staffUserId} />);
    expect(markup).toContain('No employee attendance recorded in your scope.');
    expect(markup).not.toContain('Absent');
  });
  it('hides the employee tab from teachers who have only a linked profile', () => {
    reset();
    const data = staffAttendance();
    data.people[0].kind = 'Teacher';
    data.employees = [];
    data.employeeCorrections = [];
    source.data = { attendance: data };
    const markup = html(
      <AttendanceWorkspace
        csrf="synthetic-only"
        actions={['attendance.read', 'attendance.take', 'leave.request']}
        userId={staffUserId}
      />,
    );
    expect(markup).toContain('>Daily attendance<');
    expect(markup).toContain('>Leave<');
    expect(markup).not.toContain('>Employee attendance<');
    expect(markup).not.toContain('>My attendance<');
  });
  it('shows personal history only under My attendance and keeps the office tab for monitors', () => {
    reset();
    const data = staffAttendance();
    const [own] = data.employees;
    data.employees = [own, { ...own, _id: 'UNRELATED-EMPLOYEE', ownerId: 'other' }];
    source.data = { attendance: data };
    const sharedProps = { csrf: 'synthetic-only', userId: staffUserId };
    const teacher = html(<AttendanceWorkspace {...sharedProps} actions={['attendance.read']} />);
    expect(teacher).toContain('>My attendance<');
    expect(teacher).toContain('My attendance history');
    expect(teacher).toContain(own._id);
    expect(teacher).not.toContain('UNRELATED-EMPLOYEE');
    expect(teacher).not.toContain('Teacher and staff attendance');
    const monitor = html(
      <AttendanceWorkspace {...sharedProps} actions={['attendance.read', 'attendance.monitor']} />,
    );
    expect(monitor).toContain('>Employee attendance<');
  });
  it('keeps granted own leave fields, safe fallback, Pending state and reason-required cancellation', () => {
    reset();
    source.data = { attendance: staffAttendance() };
    const markup = html(
      <AttendanceWorkspace
        csrf="synthetic-only"
        actions={staffAccount().actions}
        userId={staffUserId}
        staffPresentation
      />,
    );
    for (const name of ['personId', 'start', 'end', 'reason', 'evidence'])
      expect(markup).toContain(`name="${name}"`);
    for (const label of [
      'Request leave',
      'Own leave cancellation reason',
      'Cancel my leave',
      'Pending',
      'end date exclusive',
    ])
      expect(markup).toContain(label);
    expect(markup).toContain('action="/api/identity/form-unavailable"');
    for (const forbidden of [
      'Submit employee attendance',
      'Confirm and lock attendance',
      'Review employee verification',
      'Review leave</button>',
    ])
      expect(markup).not.toContain(forbidden);
  });
  it('does not expose Staff leave actions without the corresponding actual grant', () => {
    reset();
    source.data = { attendance: staffAttendance() };
    const markup = html(
      <AttendanceWorkspace
        csrf="synthetic-only"
        actions={['attendance.read']}
        userId={staffUserId}
        staffPresentation
      />,
    );
    expect(markup).toContain('Leave requests are unavailable with your current permissions.');
    expect(markup).not.toContain('>Request leave<');
    expect(markup).not.toContain('>Cancel my leave<');
  });
});
describe('Staff payslips display approved snapshots without payroll arithmetic or status promotion', () => {
  it('preserves every salary component, exact total, signed adjustment and original download identity', () => {
    const line = staffPayroll().lines[0],
      before = JSON.stringify(line),
      markup = html(<StaffPayslip line={line} userId={staffUserId} />);
    for (const value of [
      line.base,
      line.allowances,
      line.deductions,
      line.extraBonus,
      line.adjustments,
      line.total,
    ])
      expect(markup).toContain(pkr(value));
    for (const value of [
      line._id,
      line.runId,
      line.periodId,
      line.contractId!,
      line.attendance[0].id,
    ])
      expect(markup).toContain(value);
    expect(markup).toContain(`/api/payroll/payslips/${line._id}`);
    expect(markup).toContain(line.end);
    expect(JSON.stringify(line)).toBe(before);
  });
  it('does not call Unpaid Paid or introduce a Published/calculated status', () => {
    const lines = staffPayroll().lines;
    const unpaid = html(<StaffPayslip line={lines[0]} userId={staffUserId} />),
      paid = html(<StaffPayslip line={lines[1]} userId={staffUserId} />);
    expect(unpaid).toContain('<strong>Unpaid</strong>');
    expect(unpaid).not.toContain('<strong>Paid</strong>');
    expect(paid).toContain('<strong>Paid</strong>');
    expect(unpaid).not.toContain('Published');
    expect(unpaid).toContain('Source readiness');
  });
  it('does not render another employee salary or malformed office-mode DTO as own', () => {
    const line = { ...staffPayroll().lines[0], ownerId: 'other' };
    expect(html(<StaffPayslip line={line} userId={staffUserId} />)).toBe('');
    reset();
    const data = staffPayroll();
    data.office = true;
    source.data = { payroll: data };
    const markup = html(
      <PayrollWorkspace
        csrf="synthetic-only"
        actions={staffAccount().actions}
        userId={staffUserId}
        staffPresentation
      />,
    );
    expect(markup).not.toContain('Download approved payslip');
  });
  it('keeps zero and maximal exact precision through the existing formatter', () => {
    for (const total of ['0', '999999999999999']) {
      const line = { ...staffPayroll().lines[0], total };
      expect(html(<StaffPayslip line={line} userId={staffUserId} />)).toContain(pkr(total));
    }
  });
  it('withholds stale own amounts on loading/error and preserves true empty/permission states', () => {
    reset();
    source.data = { payroll: staffPayroll() };
    source.loading = true;
    expect(
      html(
        <PayrollWorkspace
          csrf="synthetic-only"
          actions={staffAccount().actions}
          userId={staffUserId}
          staffPresentation
        />,
      ),
    ).not.toContain('PKR 50400.00');
    source.loading = false;
    source.error = 'Synthetic source denied';
    expect(
      html(
        <PayrollWorkspace
          csrf="synthetic-only"
          actions={staffAccount().actions}
          userId={staffUserId}
          staffPresentation
        />,
      ),
    ).not.toContain('PKR 50400.00');
    source.error = '';
    const data = staffPayroll();
    data.lines = [];
    source.data = { payroll: data };
    expect(
      html(
        <PayrollWorkspace
          csrf="synthetic-only"
          actions={staffAccount().actions}
          userId={staffUserId}
          staffPresentation
        />,
      ),
    ).toContain('No approved payslip available.');
    expect(
      html(
        <PayrollWorkspace
          csrf="synthetic-only"
          actions={[]}
          userId={staffUserId}
          staffPresentation
        />,
      ),
    ).toContain('Salary and finance permissions are required.');
  });
});
describe('Staff messages use only source metadata and participant actions', () => {
  it('keeps supplied author labels, dates, content and original case reference', () => {
    reset();
    source.data = { communications: staffMessages() };
    const workspace = (
      <CommunicationWorkspace
        csrf="synthetic-only"
        actions={staffAccount().actions}
        userId={staffUserId}
        roles={['Staff']}
      />
    );
    const notices = html(workspace);
    expect(notices).toContain('Synthetic staff notice');
    expect(notices).not.toContain('New notice');
    source.query = 'view=support';
    const markup = html(workspace);
    for (const value of [
      'Assigned handler',
      'DEMO-CASE-STAFF-001',
      '2026-10-28T05:00:00Z',
      'Append private ticket update',
      'New ticket',
    ])
      expect(markup).toContain(value);
    for (const forbidden of [
      'Publish notice',
      'Assign private support handler',
      'Record notice review',
      'Assigned handlers only</option>',
    ])
      expect(markup).not.toContain(forbidden);
  });
  it('does not invent notice sender identity or allow revoked creation/reply actions', () => {
    reset();
    source.data = { communications: staffMessages() };
    source.query = 'view=support';
    const actions = staffAccount().actions.filter(
      (a) => !['ticket.create', 'ticket.reply'].includes(a),
    );
    const markup = html(
      <CommunicationWorkspace
        csrf="synthetic-only"
        actions={actions}
        userId={staffUserId}
        roles={['Staff']}
      />,
    );
    expect(markup).not.toContain('New ticket');
    expect(markup).not.toContain('Append private ticket update');
    expect(markup).not.toContain('Sender:');
  });
  it('does not grant notices authoring from a Staff role label', () => {
    reset();
    source.data = { communications: staffMessages() };
    const markup = html(
      <CommunicationWorkspace
        csrf="synthetic-only"
        actions={['notice.read']}
        userId={staffUserId}
        roles={['Staff']}
      />,
    );
    expect(markup).not.toContain('New notice');
    expect(markup).not.toContain('Edit notice draft');
    expect(markup).not.toContain('Apply notice transition');
  });
});
