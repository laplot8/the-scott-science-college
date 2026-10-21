import { moduleSession } from '@/server/identity/page-guard';
import { SessionNavigation } from '@/components/identity-forms';
import { AssessmentWorkspace } from '@/components/assessment-workspace';
export default async function Assessments() {
  const me = await moduleSession(['assessment.read', 'assessment.monitor']);
  return (
    <section className="panel wide">
      <p className="eyebrow">SYNTHETIC LOCAL ASSESSMENTS</p>
      <h1>Tests, examinations and results</h1>
      <SessionNavigation me={me} />
      <p>
        Recorded source marks, independent review and retained publication history. Live
        grading/academic authority remains pending college approval.
      </p>
      <AssessmentWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} />
    </section>
  );
}
