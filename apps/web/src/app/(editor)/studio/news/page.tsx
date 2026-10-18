import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentEditor } from '@/lib/auth/session';
import { NewsArticle } from '@/models';
import { pageMetadata } from '@/lib/seo';
import { Badge, Breadcrumbs, EmptyState, Pagination } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { NewsCategoryCreator } from '@/components/sections/news-editor';
import { paginationSchema } from '@/lib/validation';
const scheduled = (date: Date) => date.getTime() > Date.now();
export const metadata = {
  ...pageMetadata('News editorial desk', 'Secured news publishing tools.', '/studio/news'),
  robots: { index: false, follow: false },
};
export default async function NewsDesk({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  const parsed = paginationSchema.safeParse(await searchParams);
  const { page: requestedPage, limit } = parsed.success ? parsed.data : { page: 1, limit: 20 };
  const total = await NewsArticle.countDocuments();
  const pages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(requestedPage, pages);
  const docs = await NewsArticle.find()
    .select('title slug state developmentOnly publishedAt')
    .sort({ updatedAt: -1, _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit);
  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Studio', href: '/studio' }, { label: 'News desk' }]} />
      <p className="eyebrow">Website editorial tools</p>
      <h1>News desk.</h1>
      <p>
        Create, review, schedule and archive public college updates. Only approved, effective
        publications appear on the website.
      </p>
      <div className="editor-actions">
        <Button asChild>
          <Link href="/studio/news/new">Create article</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/news">View public news</Link>
        </Button>
      </div>
      {docs.length ? (
        <div className="news-desk-list">
          {docs.map((doc) => (
            <article key={doc._id.toString()}>
              <div>
                <h2>
                  <Link href={`/studio/news/${doc._id}`}>{doc.title}</Link>
                </h2>
                <p>/news/{doc.slug}</p>
              </div>
              <div>
                <Badge>{doc.state}</Badge>
                {doc.developmentOnly && <span>Development only</span>}
                {doc.state === 'published' && doc.publishedAt && (
                  <span>{scheduled(doc.publishedAt) ? 'Scheduled' : 'Released'}</span>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState title="No articles yet.">
          Create a draft to start. Nothing is published automatically.
        </EmptyState>
      )}
      {pages > 1 && (
        <Pagination
          page={page}
          pages={pages}
          href={(value) => `/studio/news?page=${value}&limit=${limit}`}
        />
      )}
      {actor.role === 'Admin' && <NewsCategoryCreator />}
    </div>
  );
}
