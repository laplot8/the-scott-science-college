import { redirect } from 'next/navigation';
import { currentEditor } from '@/lib/auth/session';
import { newsEditorOptions } from '@/repositories/news-editor';
import { NewsEditor } from '@/components/sections/news-editor';
import { Breadcrumbs } from '@/components/ui/primitives';
import { pageMetadata } from '@/lib/seo';
export const metadata = {
  ...pageMetadata('Create news article', 'Secured article editor.', '/studio/news/new'),
  robots: { index: false, follow: false },
};
export default async function CreateNews() {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  const options = await newsEditorOptions();
  return (
    <div className="shell page-content">
      <Breadcrumbs
        items={[{ label: 'News desk', href: '/studio/news' }, { label: 'Create article' }]}
      />
      <p className="eyebrow">News desk</p>
      <h1>Create an article.</h1>
      <NewsEditor initial={null} role={actor.role} {...options} />
    </div>
  );
}
