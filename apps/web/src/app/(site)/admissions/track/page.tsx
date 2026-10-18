import { AdmissionTracker } from '@/components/sections/admission-tracker';
import { Breadcrumbs } from '@/components/ui/primitives';
import { pageMetadata } from '@/lib/seo';
export const metadata = {
  ...pageMetadata(
    'Track your application securely',
    'Verify your application email to view your admissions status privately.',
    '/admissions/track',
  ),
  robots: { index: false, follow: false },
};
export default function TrackAvailability() {
  return (
    <div className="shell page-content application-page">
      <Breadcrumbs
        items={[{ label: 'Admissions', href: '/admissions' }, { label: 'Track application' }]}
      />
      <header className="application-heading">
        <p className="eyebrow">The Scott Science College · Admissions</p>
        <h1>
          A little clarity.
          <br />
          <em>At every step.</em>
        </h1>
        <p>Follow your application through a secure email verification.</p>
      </header>
      <AdmissionTracker />
    </div>
  );
}
