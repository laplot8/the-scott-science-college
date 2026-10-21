import { moduleSession } from '@/server/identity/page-guard';
import { SessionNavigation } from '@/components/identity-forms';
import { LearningWorkspace } from '@/components/learning-workspace';
export default async function Learning() {
  const me = await moduleSession(['learning.read', 'learning.monitor']);
  return (
    <section className="panel wide">
      <p className="eyebrow">SYNTHETIC LOCAL ACADEMIC WORK</p>
      <h1>Diary, homework and materials</h1>
      <SessionNavigation me={me} />
      <p>
        Assigned teaching, enrolled student work and private attachments. Institutional policy and
        production file scanning remain pending.
      </p>
      <LearningWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} />
    </section>
  );
}
