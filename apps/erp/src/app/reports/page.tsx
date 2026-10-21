import { moduleSession } from '@/server/identity/page-guard';
import { SessionNavigation } from '@/components/identity-forms';
import { ReportWorkspace } from '@/components/report-workspace';
export default async function Reports() {
  const me = await moduleSession(['report.read']);
  return (
    <section className="panel wide">
      <p className="eyebrow">PRIVATE SYNTHETIC REPORTS</p>
      <h1>Academic reports and PTM</h1>
      <SessionNavigation me={me} />
      <ReportWorkspace csrf={me.csrf} />
    </section>
  );
}
