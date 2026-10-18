import { SupportFollowUp } from '@/components/sections/support-follow-up';
import { PageIntro } from '@/components/ui/page-intro';
import { pageMetadata } from '@/lib/seo';
export const metadata = {
  ...pageMetadata(
    'Private ticket follow-up',
    'Read your website ticket status using your private emailed link.',
    '/report-a-problem/follow-up',
  ),
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
};
export default function FollowUp() {
  return (
    <div className="shell page-content narrow support-page">
      <PageIntro
        title="Your website ticket."
        eyebrow="Private follow-up"
        breadcrumbs={[
          { label: 'Report a problem', href: '/report-a-problem' },
          { label: 'Private follow-up' },
        ]}
      />
      <SupportFollowUp />
    </div>
  );
}
