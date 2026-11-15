import { staffSelfService } from '@/components/staff-presentation';
import { moduleSession } from '@/server/identity/page-guard';
import { WorkspaceShell } from '@/components/workspace-shell';
import { PayrollWorkspace } from '@/components/payroll-workspace';
import '../finance-premium.css';
export default async function Payroll() {
  const me = await moduleSession(['payroll.office', 'payroll.read']);
  const staffView = me.roles.includes('Staff') && staffSelfService(me.actions, 'salary');
  if (me.roles.includes('Principal'))
    return (
      <WorkspaceShell me={me} title="Payroll">
        <p>Payroll is unavailable in the Principal workspace.</p>
      </WorkspaceShell>
    );
  return (
    <WorkspaceShell
      me={me}
      title={
        me.actions.includes('payroll.office') ? 'Payroll and expenses' : 'My salary and payslips'
      }
      eyebrow="STAFF PAYROLL & KHATA"
      guide="View monthly salary statements, approved payslips, and office khata records."
    >
      <PayrollWorkspace
        staffPresentation={staffView}
        csrf={me.csrf}
        actions={me.actions}
        userId={me.id}
      />
    </WorkspaceShell>
  );
}
