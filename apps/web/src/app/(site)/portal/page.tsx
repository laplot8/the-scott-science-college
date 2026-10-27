import Link from 'next/link';
import { redirect } from 'next/navigation';
import { portalSignInUrl } from '@/lib/portal';
import { Construction, ArrowLeft, ArrowUpRight } from 'lucide-react';
import { PageIntro } from '@/components/ui/page-intro';
import { Button } from '@/components/ui/button';
import { pageMetadata } from '@/lib/seo';

export const metadata = {
  ...pageMetadata(
    'Portal — In progress',
    'The Scott Science College portal is still in progress. Please check back later.',
    '/portal',
  ),
  robots: { index: false, follow: true },
};

export default function Portal() {
  const destination = portalSignInUrl(process.env.ERP_PORTAL_ORIGIN);
  if (destination) redirect(destination);
  return (
    <div className="shell page-content narrow">
      <PageIntro
        eyebrow="The Scott Science College · Portal"
        title="Portal is still in progress."
        breadcrumbs={[{ label: 'Portal' }]}
      >
        <p>We’re working on the Scott portal. Please check back later.</p>
      </PageIntro>
      <p className="eyebrow">
        <Construction size={24} aria-hidden /> Under development
      </p>
      <div className="button-row">
        <Button asChild>
          <Link href="/">
            <ArrowLeft size={17} aria-hidden /> Return home
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/contact">
            Contact Scott <ArrowUpRight size={17} aria-hidden />
          </Link>
        </Button>
      </div>
    </div>
  );
}
