import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentEditor } from '@/lib/auth/session';
import { NewsArticle } from '@/models';
import { pageMetadata } from '@/lib/seo';
import { Breadcrumbs } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { NewsCategoryCreator } from '@/components/sections/news-editor';
import { NewsDeskTable, type NewsItemDto } from '@/components/studio/collection-tables';

export const metadata = {
  ...pageMetadata('News editorial desk', 'Secured news publishing tools.', '/studio/news'),
  robots: { index: false, follow: false },
};

export default async function NewsDesk() {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');

  const docs = (await NewsArticle.find()
    .select('title slug state developmentOnly publishedAt newsType featured updatedAt')
    .sort({ updatedAt: -1, _id: -1 })
    .limit(100)
    .lean()) as Array<{
    _id: unknown;
    title: string;
    slug: string;
    state: string;
    developmentOnly?: boolean;
    publishedAt?: Date | null;
    newsType?: string;
    featured?: boolean;
  }>;

  const items: NewsItemDto[] = docs.map((doc) => ({
    id: String(doc._id),
    title: doc.title,
    slug: doc.slug,
    state: doc.state,
    developmentOnly: !!doc.developmentOnly,
    publishedAt: doc.publishedAt ? new Date(doc.publishedAt).toISOString() : null,
    newsType: doc.newsType,
    featured: !!doc.featured,
  }));

  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Studio', href: '/studio' }, { label: 'News desk' }]} />
      <p className="eyebrow">Website editorial tools</p>
      <h1>News desk.</h1>
      <p>
        Create, review, schedule and archive public college updates. Only approved, effective
        publications appear on the website.
      </p>

      <div className="editor-actions" style={{ marginBottom: 24 }}>
        <Button asChild>
          <Link href="/studio/news/new">Create article</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/news">View public news</Link>
        </Button>
      </div>

      <NewsDeskTable items={items} />

      {actor.role === 'Admin' && (
        <div style={{ marginTop: 32 }}>
          <NewsCategoryCreator />
        </div>
      )}
    </div>
  );
}
