import { notFound, redirect } from 'next/navigation';
import { currentEditor } from '@/lib/auth/session';
import { NewsArticle } from '@/models';
import { objectIdSchema, newsTypes } from '@/lib/content/news';
import { editorNewsDto } from '@/services/news-editor';
import { resolveRichContent } from '@/repositories/rich-content';
import { approvedImage } from '@/repositories/media';
import { NewsArticleView, type ArticleContent } from '@/components/sections/news-article';
export const metadata = {
  title: 'Private article preview',
  robots: { index: false, follow: false },
};
export default async function NewsPreview({ params }: { params: Promise<{ id: string }> }) {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  const id = (await params).id;
  if (!objectIdSchema.safeParse(id).success) notFound();
  const doc = await NewsArticle.findById(id);
  if (!doc) notFound();
  const draft = editorNewsDto(doc);
  const item: ArticleContent = {
    title: draft.title,
    slug: draft.slug,
    description: draft.excerpt,
    date: draft.publishedAt ?? '',
    type: draft.newsType,
    category: newsTypes[draft.newsType],
    featured: draft.featured,
    pinned: draft.pinned,
    body: draft.body,
    blocks: (await resolveRichContent(draft.richBody)) ?? [],
    image: await approvedImage(draft.assetId),
    imageCaption: draft.imageCaption,
    seoTitle: '',
    seoDescription: '',
    authorLabel: undefined,
    authorKind: draft.authorKind,
    modified: undefined,
  };
  return <NewsArticleView item={item} preview />;
}
