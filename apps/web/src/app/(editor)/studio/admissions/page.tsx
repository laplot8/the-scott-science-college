import { redirect } from 'next/navigation';
import { currentEditor } from '@/lib/auth/session';
import { editorAdmissionsDto } from '@/services/admissions-editor';
import { newsEditorOptions } from '@/repositories/news-editor';
import { AdmissionsEditor } from '@/components/sections/admissions-editor';
import { Breadcrumbs } from '@/components/ui/primitives';
import { AdmissionReview } from '@/components/sections/admission-review';
export const metadata = {
  title: 'Admissions content desk',
  robots: { index: false, follow: false },
};
export default async function AdmissionsDesk() {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  const [initial, { images }] = await Promise.all([editorAdmissionsDto(), newsEditorOptions()]);
  return (
    <div className="shell page-content">
      <Breadcrumbs
        items={[{ label: 'Studio', href: '/studio' }, { label: 'Admissions content' }]}
      />
      <p className="eyebrow">Website content studio</p>
      <h1>Admissions content.</h1>
      <AdmissionsEditor initial={initial} role={actor.role} images={images} />
      {actor.role === 'Admin' && <AdmissionReview />}
    </div>
  );
}
