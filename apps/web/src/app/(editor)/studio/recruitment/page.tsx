import { RecruitmentDesk } from '@/components/sections/recruitment-desk';
import { Breadcrumbs } from '@/components/ui/primitives';
import { currentEditor } from '@/lib/auth/session';
import { redirect } from 'next/navigation';
import Link from 'next/link';
export const metadata = {
  title: 'Confidential recruitment',
  robots: { index: false, follow: false },
};
export default async function Recruitment() {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  if (!actor.recruitmentAccess)
    return (
      <div className="shell page-content">
        <h1>Recruitment access is restricted.</h1>
        <p>
          An authorized operator must grant confidential recruitment access to your editorial
          account.
        </p>
        <Link href="/studio">Return to studio</Link>
      </div>
    );
  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Studio', href: '/studio' }, { label: 'Recruitment' }]} />
      <h1>Recruitment applications.</h1>
      <RecruitmentDesk />
    </div>
  );
}
