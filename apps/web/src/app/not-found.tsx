import Link from 'next/link';
import { House, ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SafeBackLink } from '@/components/ui/safe-back-link';
export default function NotFound() {
  return (
    <section className="not-found-page" aria-labelledby="not-found-title">
      <div className="shell narrow not-found-content">
        <p className="eyebrow">The Scott Science College</p>
        <p className="not-found-code" aria-hidden="true">
          404
        </p>
        <h1 id="not-found-title">Page Not Found</h1>
        <p className="not-found-message">
          The page you’re looking for may have moved, been renamed, or is no longer available.
        </p>
        <div className="button-row">
          <Button asChild>
            <Link href="/">
              <House size={18} aria-hidden /> Back to Home
            </Link>
          </Button>
          <SafeBackLink />
        </div>
        <Link href="/contact" className="text-link">
          Need a hand? Contact Scott <ArrowUpRight size={17} aria-hidden />
        </Link>
      </div>
    </section>
  );
}
