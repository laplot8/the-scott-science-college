import { SessionNavigation } from '@/components/identity-forms';
import { pageSession } from '@/server/identity/page-guard';
import { LearningSummary } from '@/components/learning-summary';
export default async function Dashboard() {
  const me = await pageSession();
  return (
    <section className="panel">
      <p className="eyebrow">AUTHENTICATED WORKSPACE</p>
      <h1>Welcome, {me.displayName}</h1>
      <p>Active roles: {me.roles.join(', ')}.</p>
      <SessionNavigation me={me} />
      <h2>Local academic workspace</h2>
      <p>
        Your account, session and permissions are active. Open Academic registry to manage or view
        authorized synthetic profiles and dated memberships. Class timetable provides authorized
        published lessons and scheduling tools. Attendance & leave provides controlled records and
        reviews. Diary & homework provides enrolled academic work and private submissions. Results
        and finance remain in their later development phases.
      </p>
      <p>Only synthetic records are enabled in this local application.</p>
      {me.actions.some((a) => ['learning.read', 'learning.monitor'].includes(a)) && (
        <LearningSummary />
      )}
    </section>
  );
}
