import { redirect, notFound } from 'next/navigation';
import { currentEditor } from '@/lib/auth/session';
import { newsEditorOptions } from '@/repositories/news-editor';
import { ProgramEditor } from '@/components/sections/program-editor';
import { Breadcrumbs } from '@/components/ui/primitives';
import { Program } from '@/models';
import { editorProgramDto } from '@/services/program-editor';
import { objectIdSchema } from '@/lib/content/news';
export const metadata = { title: 'Edit program', robots: { index: false, follow: false } };
export default async function EditProgram({ params }: { params: Promise<{ id: string }> }) {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  const { id } = await params;
  if (!objectIdSchema.safeParse(id).success) notFound();
  const doc = await Program.findById(id);
  if (!doc) notFound();
  const { images } = await newsEditorOptions();
  return (
    <div className="shell page-content">
      <Breadcrumbs
        items={[{ label: 'Program desk', href: '/studio/programs' }, { label: 'Edit program' }]}
      />
      <p className="eyebrow">Program desk</p>
      <h1>Edit program.</h1>
      <ProgramEditor key={id} initial={editorProgramDto(doc)} role={actor.role} images={images} />
    </div>
  );
}
