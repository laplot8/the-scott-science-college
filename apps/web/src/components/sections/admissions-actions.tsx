import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Shared public navigation only; the application route enforces all intake gates. */
export function AdmissionsActions({
  inquiryHref,
  applyHref,
  availability,
}: {
  inquiryHref: string;
  applyHref: string;
  availability: 'available' | 'unavailable' | 'unknown';
}) {
  const available = availability === 'available';
  return (
    <>
      <div className="admissions-main-actions" role="group" aria-label="Admissions actions">
        <Button asChild appearance="institutional">
          <Link href={available ? applyHref : inquiryHref}>
            {available ? 'Apply Online' : 'Get admissions guidance'}{' '}
            <ArrowUpRight size={18} aria-hidden />
          </Link>
        </Button>
        <Button asChild appearance="institutional" variant="outline">
          <Link href={available ? inquiryHref : applyHref}>
            {available ? 'Get admissions guidance' : 'Check application availability'}
          </Link>
        </Button>
        <Link className="text-link" href="/admissions/track">
          Follow up on an application <ArrowUpRight size={17} aria-hidden />
        </Link>
      </div>
      <p className="small-copy">
        {availability === 'unknown'
          ? 'Application availability cannot be checked right now. Ask the college for guidance.'
          : available
            ? 'Check the approved requirements before applying.'
            : 'Online applications are currently unavailable. Ask the college how to apply.'}{' '}
        Already applied? Use your application reference and email to follow up securely.
      </p>
    </>
  );
}
