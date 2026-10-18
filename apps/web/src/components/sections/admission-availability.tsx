import Link from 'next/link';
import { ArrowUpRight, FileText, ShieldCheck } from 'lucide-react';
import { getAdmissions } from '@/repositories/admissions';
import { admissionsLabels, admissionInquiryHref } from '@/lib/content/admissions';
import { Breadcrumbs } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
export async function AdmissionAvailability({
  kind,
  program,
}: {
  kind: 'apply' | 'track';
  program?: string;
}) {
  const data = await getAdmissions().catch(() => null),
    selected = data?.programs.find((p) => p.slug === program),
    inquiry = admissionInquiryHref(selected?.slug),
    apply = kind === 'apply';
  return (
    <div className="shell page-content admission-availability">
      <Breadcrumbs
        items={[
          { label: 'Admissions', href: '/admissions' },
          { label: apply ? 'Apply online' : 'Application follow-up' },
        ]}
      />
      <div className="availability-content">
        {apply ? (
          <FileText size={34} strokeWidth={1} aria-hidden />
        ) : (
          <ShieldCheck size={34} strokeWidth={1} aria-hidden />
        )}
        <p className="eyebrow">The Scott Science College · Admissions</p>
        <h1>{apply ? 'Your application starts with clarity.' : 'Follow up on an application.'}</h1>
        <p className="availability-status">
          {apply
            ? 'Online applications are not available on this website.'
            : 'Secure online tracking is not available on this website.'}
        </p>
        <p>
          {apply
            ? 'Ask the college to confirm the current application process, entry requirements and how to submit your documents.'
            : 'Contact the college through the inquiry form to ask how to follow up securely. A reference alone cannot be used here to look up an applicant’s private record.'}
        </p>
        {selected && (
          <p>
            <strong>Program:</strong> {selected.title}
          </p>
        )}
        <div className="notice">
          <strong>
            {data ? admissionsLabels[data.status] : 'Intake information is temporarily unavailable'}
          </strong>
          <p>
            Published intake information does not by itself enable online applications or tracking.
          </p>
        </div>
        <p>
          {apply
            ? 'The contact form sends an inquiry. It does not submit an application, reserve a place or take a payment.'
            : 'Keep identity documents and private academic records out of your inquiry. Ask which verified channel to use for sensitive details.'}
        </p>
        <div className="editor-actions">
          <Button asChild>
            <Link href={inquiry}>
              Contact admissions <ArrowUpRight size={17} aria-hidden />
            </Link>
          </Button>
          <Link
            href={selected ? `/admissions?program=${selected.slug}#choose-program` : '/admissions'}
            className="text-link"
          >
            Back to admissions
          </Link>
        </div>
      </div>
    </div>
  );
}
