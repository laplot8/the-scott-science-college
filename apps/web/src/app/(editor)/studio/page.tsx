import { currentEditor } from '@/lib/auth/session';
import { LoginForm } from '@/components/sections/login-form';
import { StudioTools } from '@/components/sections/studio-tools';
import { studioDashboard } from '@/services/studio-dashboard';
import Link from 'next/link';
import { pageMetadata } from '@/lib/seo';
export const dynamic = 'force-dynamic';
export const metadata = {
  ...pageMetadata('Editorial studio', 'Secured website content tools.', '/studio'),
  robots: { index: false, follow: false },
};
export default async function Studio() {
  const user = await currentEditor();
  if (!user)
    return (
      <div className="shell page-content studio-sign-in">
        <div>
          <div className="eyebrow">Website editorial access</div>
          <h1>Editorial studio</h1>
          <p>Sign in with an authorized website editor account.</p>
          <p className="small-copy">
            Manage college stories, photographs and public website information in one place.
          </p>
          <Link href="/" className="text-link">
            Return to the college website →
          </Link>
        </div>
        <div className="studio-login-panel">
          <LoginForm />
        </div>
      </div>
    );
  const dashboard = await studioDashboard(user);
  return (
    <div className="shell page-content">
      <div className="eyebrow">Website editorial tools</div>
      <h1>Welcome, {user.displayName}.</h1>
      <p>{user.websiteRole} · public website content only</p>
      <section className="studio-summary">
        <h2>Website overview</h2>
        <p>
          Counts describe editorial state; publication dates, expiry, verification and media
          approval still govern public visibility.
        </p>
        <div className="studio-metrics">
          {dashboard.items.map((item) => (
            <article className="card" key={item.href}>
              <h3>
                <Link href={item.href}>{item.label}</Link>
              </h3>
              <dl>
                <dt>Draft</dt>
                <dd>{item.draft}</dd>
                <dt>In review</dt>
                <dd>{item.review}</dd>
                <dt>Published state</dt>
                <dd>{item.published}</dd>
                <dt>Archived</dt>
                <dd>{item.archived}</dd>
              </dl>
            </article>
          ))}
        </div>
        {dashboard.unreadInquiries !== null && (
          <p>
            <Link href="/studio/inquiries">
              Unread website inquiries: {dashboard.unreadInquiries}
            </Link>
          </p>
        )}
        {dashboard.receivedTickets !== null && (
          <p>
            <Link href="/studio/support">
              Received website tickets: {dashboard.receivedTickets}
            </Link>
          </p>
        )}
      </section>
      <h2>Content and account tools</h2>
      <StudioTools
        role={user.role}
        inquiryAccess={user.inquiryAccess}
        recruitmentAccess={user.recruitmentAccess}
        supportAccess={user.supportAccess}
      />
    </div>
  );
}
