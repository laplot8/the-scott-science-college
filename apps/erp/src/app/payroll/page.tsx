import { moduleSession } from '@/server/identity/page-guard';
import { SessionNavigation } from '@/components/identity-forms';
import { PayrollWorkspace } from '@/components/payroll-workspace';
export default async function Payroll() {
  const me = await moduleSession(['payroll.office', 'payroll.read']);
  return (
    <section className="panel wide">
      <p className="eyebrow">SYNTHETIC LOCAL HR & FINANCE</p>
      <h1>Payroll, replacements and Khata</h1>
      <SessionNavigation me={me} />
      <p>
        Only approved synthetic contracts, verified attendance and delivered replacement teaching
        feed salary proposals. Live pay advice, HR rules and expense authority remain PolicyPending.
      </p>
      <PayrollWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} />
    </section>
  );
}
