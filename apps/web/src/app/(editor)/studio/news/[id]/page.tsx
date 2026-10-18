import { notFound, redirect } from 'next/navigation';
import { currentEditor } from '@/lib/auth/session';
import { NewsArticle } from '@/models';
import { newsEditorOptions } from '@/repositories/news-editor';
import { editorNewsDto } from '@/services/news-editor';
import { objectIdSchema } from '@/lib/content/news';
import { NewsEditor } from '@/components/sections/news-editor';
import { Breadcrumbs } from '@/components/ui/primitives';
export const metadata = { title: 'Edit news article', robots: { index: false, follow: false } };
export default async function EditNews({ params }: { params: Promise<{ id: string }> }) {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  const id = (await params).id;
  if (!objectIdSchema.safeParse(id).success) notFound();
  const doc = await NewsArticle.findById(id);
  if (!doc) notFound();
  const options = await newsEditorOptions();
  return (
    <div className="shell page-content">
      <Breadcrumbs
        items={[{ label: 'News desk', href: '/studio/news' }, { label: 'Edit article' }]}
      />
      <p className="eyebrow">News desk</p>
      <h1>Edit article.</h1>
      <NewsEditor
        key={doc._id.toString()}
        initial={editorNewsDto(doc)}
        role={actor.role}
        {...options}
      />
    </div>
  );
}
