import { SessionNavigation } from '@/components/identity-forms';
import { pageSession } from '@/server/identity/page-guard';
export default async function Dashboard() {
  const me = await pageSession();
  return (
    <section className="panel">
      <p className="eyebrow">AUTHENTICATED WORKSPACE</p>
      <h1>Welcome, {me.displayName}</h1>
      <p>Active roles: {me.roles.join(', ')}.</p>
      <SessionNavigation me={me} />
      <h2>Identity foundation ready</h2>
      <p>
        Your account, session and permissions are active. Academic registry, teaching, attendance,
        results and finance modules are scheduled for later phases; no operational totals are shown
        here.
      </p>
      <p>Only synthetic records are enabled in this local application.</p>
    </section>
  );
}
