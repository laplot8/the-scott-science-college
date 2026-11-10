import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Construction, ArrowLeft, ArrowUpRight } from 'lucide-react';
import { PageIntro } from '@/components/ui/page-intro';
import { Button } from '@/components/ui/button';
import { pageMetadata } from '@/lib/seo';
import { portalSignInUrl } from '@/lib/portal';
import { env } from '@/lib/env';

export const metadata = {
  ...pageMetadata(
    'Portal — In progress',
    'The Scott Science College portal is still in progress. Please check back later.',
    '/portal',
  ),
  robots: { index: false, follow: true },
};

export const dynamic = 'force-dynamic';

export default function Portal() {
  const { ERP_PORTAL_ORIGIN, APP_URL } = env();
  const destination = portalSignInUrl(ERP_PORTAL_ORIGIN, APP_URL);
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
        <Button asChild appearance="institutional">
          <Link href="/">
            <ArrowLeft size={17} aria-hidden /> Return home
          </Link>
        </Button>
        <Button asChild appearance="institutional" variant="outline">
          <Link href="/contact">
            Contact Scott <ArrowUpRight size={17} aria-hidden />
          </Link>
        </Button>
      </div>
    </div>
  );
}
