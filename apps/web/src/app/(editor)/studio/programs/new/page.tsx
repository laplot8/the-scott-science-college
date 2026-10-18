import { redirect } from 'next/navigation';
import { currentEditor } from '@/lib/auth/session';
import { newsEditorOptions } from '@/repositories/news-editor';
import { ProgramEditor } from '@/components/sections/program-editor';
import { Breadcrumbs } from '@/components/ui/primitives';
export const metadata = { title: 'Create program', robots: { index: false, follow: false } };
export default async function NewProgram() {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  const { images } = await newsEditorOptions();
  return (
    <div className="shell page-content">
      <Breadcrumbs
        items={[{ label: 'Program desk', href: '/studio/programs' }, { label: 'Create program' }]}
      />
      <p className="eyebrow">Program desk</p>
      <h1>Create a program.</h1>
      <ProgramEditor initial={null} role={actor.role} images={images} />
    </div>
  );
}
