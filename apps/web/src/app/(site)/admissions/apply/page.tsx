import { AdmissionAvailability } from '@/components/sections/admission-availability';
import { pageMetadata } from '@/lib/seo';
import { getAdmissions } from '@/repositories/admissions';
import { AdmissionApplicationForm } from '@/components/sections/admission-application';
import { Breadcrumbs } from '@/components/ui/primitives';
import { digest } from '@/lib/auth/crypto';
export const metadata = {
  ...pageMetadata(
    'Apply for admission',
    'Check application availability and submit through the approved admissions process.',
    '/admissions/apply',
  ),
  robots: { index: false, follow: false },
};
export default async function ApplyAvailability({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const data = await getAdmissions().catch(() => null);
  const programs = data?.programs.filter((p) => p.intakeStatus === 'open') ?? [];
  if (data?.status === 'open' && data.content?.applicationPolicy.enabled && programs.length)
    return (
      <div className="shell page-content application-page">
        <Breadcrumbs
          items={[{ label: 'Admissions', href: '/admissions' }, { label: 'Apply online' }]}
        />
        <header className="application-heading">
          <p className="eyebrow">The Scott Science College · Admissions</p>
          <h1>
            A new beginning.
            <br />
            <em>One step at a time.</em>
          </h1>
          <p>Prepare your contact details and previous academic record. Review, then send.</p>
        </header>
        <AdmissionApplicationForm
          programs={programs}
          policy={data.content.applicationPolicy}
          policyToken={digest(JSON.stringify(data.content.applicationPolicy))}
          selected={typeof query.program === 'string' ? query.program : undefined}
        />
      </div>
    );
  return (
    <AdmissionAvailability
      kind="apply"
      program={typeof query.program === 'string' ? query.program : undefined}
    />
  );
}
