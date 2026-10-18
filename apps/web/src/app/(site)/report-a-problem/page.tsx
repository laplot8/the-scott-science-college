import Link from 'next/link';
import { SupportForm } from '@/components/sections/support-form';
import { env } from '@/lib/env';
import { PageIntro } from '@/components/ui/page-intro';
import { pageMetadata } from '@/lib/seo';
export const metadata = {
  ...pageMetadata(
    'Website feedback',
    'Report a content, accessibility or technical problem on the website.',
    '/report-a-problem',
  ),
  robots: { index: false, follow: false },
};
export default function Feedback() {
  return (
    <div className="shell page-content narrow support-page">
      <PageIntro
        breadcrumbs={[{ label: 'Website feedback' }]}
        eyebrow="Help us improve"
        title="Tell us what happened."
      >
        <p>
          Report a website issue. Please leave out passwords, identity documents and private
          academic information.
        </p>
      </PageIntro>
      <aside className="notice">
        <h2>Sensitive or confidential matters</h2>
        <p>
          Do not describe student or employee complaints in this website form.{' '}
          <Link href="/contact?category=general&subject=confidential-contact-request#inquiry">
            Request a confidential contact channel
          </Link>{' '}
          without including complaint details, then use the private process confirmed by the
          college.
        </p>
      </aside>
      <p>
        No student or staff account is needed. After saving, use the private link sent to your email
        to read status updates and support replies.
      </p>
      <SupportForm local={env().NODE_ENV !== 'production'} />
    </div>
  );
}
