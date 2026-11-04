import { staffSelfService } from '@/components/staff-presentation';
import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { PayrollWorkspace } from '@/components/payroll-workspace';
export default async function Payroll() {
  const me = await moduleSession(['payroll.office', 'payroll.read']);
  const staffView = me.roles.includes('Staff') && staffSelfService(me.actions, 'salary');
  return (
    <WorkspaceShell
      me={me}
      title={staffView ? 'My salary and payslips' : 'Payroll, replacements and Khata'}
      eyebrow="SYNTHETIC LOCAL HR & FINANCE"
    >
      <p>
        Only approved synthetic contracts, verified attendance and delivered replacement teaching
        feed salary proposals. Live pay advice, HR rules and expense authority remain PolicyPending.
      </p>
      <PayrollWorkspace
        staffPresentation={staffView}
        csrf={me.csrf}
        actions={me.actions}
        userId={me.id}
      />
    </WorkspaceShell>
  );
}
