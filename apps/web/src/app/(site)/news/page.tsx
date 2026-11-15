import Link from 'next/link';
import { ArrowUpRight, Search } from 'lucide-react';
import { getNewsHub } from '@/repositories/news';
import { newsQuerySchema, newsHref, newsTypes, newsDate } from '@/lib/content/news';
import {
  Breadcrumbs,
  SectionContainer,
  EmptyState,
  TextField,
  Select,
  FormField,
  Pagination,
} from '@/components/ui/primitives';
import { RetryPanel } from '@/components/ui/site-feedback';
import { Button } from '@/components/ui/button';
import { NewsStory } from '@/components/sections/news-story';
import { pageMetadata, collectionMetadata } from '@/lib/seo';
import { logEvent } from '@/lib/logging';
import { ReactiveCollection } from '@/components/sections/reactive-collection';
const baseMetadata = pageMetadata(
  'News & announcements',
  'Read published college news, academic announcements and official notices from The Scott Science College.',
  '/news',
);
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
export default async function NewsPage({ searchParams }: Props) {
  const parsed = newsQuerySchema.safeParse(await searchParams);
  const query = parsed.success ? parsed.data : newsQuerySchema.parse({});
  let hub: Awaited<ReturnType<typeof getNewsHub>> | null = null;
  try {
    hub = await getNewsHub(query);
  } catch {
    logEvent('news_content_unavailable', { code: 'DATABASE_UNAVAILABLE' });
  }
  const filtered = !!(query.q || query.type || query.category);
  return (
    <>
      <section className="news-hero surface">
        <div className="shell">
          <Breadcrumbs items={[{ label: 'News' }]} />
          <div className="news-hero-inner">
            <div>
              <p className="eyebrow">From the college</p>
              <h1>
                News &<br />
                announcements.
              </h1>
            </div>
            <p className="lead">
              College updates, academic announcements and notices. Find what matters to you.
            </p>
          </div>
        </div>
      </section>
      <SectionContainer className="news-hub">
        <ReactiveCollection
          summary={hub ? `${hub.total} updates found` : 'News is temporarily unavailable'}
          paginationFocusTargetId="news-grid-start"
          paginationScrollBehavior="smooth"
        >
          <form
            action="/news"
            method="get"
            className="news-search"
            aria-label="Search and filter news"
          >
            <FormField id="news-q" label="Search news">
              <div className="search-field">
                <Search size={18} aria-hidden />
                <TextField
                  id="news-q"
                  name="q"
                  type="search"
                  defaultValue={query.q}
                  maxLength={100}
                  placeholder="Search by keyword"
                />
              </div>
            </FormField>
            <FormField id="news-type" label="News type">
              <Select id="news-type" name="type" defaultValue={query.type}>
                <option value="">All types</option>
                {Object.entries(newsTypes).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </FormField>
            {!!hub?.categories.length && (
              <FormField id="news-category" label="Category">
                <Select id="news-category" name="category" defaultValue={query.category}>
                  <option value="">All categories</option>
                  {hub.categories.map((v) => (
                    <option key={v.slug} value={v.slug}>
                      {v.title}
                    </option>
                  ))}
                </Select>
              </FormField>
            )}
            {query.limit !== 6 && <input type="hidden" name="limit" value={query.limit} />}
            <Button nativeSubmit type="submit">
              Find news
            </Button>
          </form>
          {filtered && (
            <Link href="/news" className="text-link clear-program-filters">
              Clear filters
            </Link>
          )}
          {!parsed.success && (
            <p role="alert" className="error">
              These search options are invalid. Enter a keyword and choose a filter to try again.
            </p>
          )}
          <nav aria-label="News types" className="news-filters">
            <Link
              href={newsHref(query, { type: '', page: 1 })}
              aria-current={!query.type ? 'page' : undefined}
            >
              All updates
            </Link>
            {Object.entries(newsTypes).map(([type, label]) => (
              <Link
                key={type}
                href={newsHref(query, { type: type as keyof typeof newsTypes, page: 1 })}
                aria-current={query.type === type ? 'page' : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
          {!hub ? (
            <RetryPanel />
          ) : (
            <>
              {!!hub.notices.length && (
                <aside className="pinned-notices" aria-labelledby="notice-heading">
                  <h2 id="notice-heading">Official notices</h2>
                  <div>
                    {hub.notices.map((item) => (
                      <article key={item.slug}>
                        <p className="eyebrow">Pinned notice</p>
                        <h3>
                          <Link href={`/news/${item.slug}`}>
                            {item.title} <ArrowUpRight size={18} aria-hidden />
                          </Link>
                        </h3>
                        <time dateTime={item.date}>{newsDate(item.date)}</time>
                      </article>
                    ))}
                  </div>
                </aside>
              )}
              {hub.featured && <NewsStory item={hub.featured} featured />}
              <div id="news-grid-start" tabIndex={-1} className="news-results-heading">
                <h2>{filtered ? 'Search results' : 'Latest updates'}</h2>
                <p>
                  {hub.total} {hub.total === 1 ? 'article' : 'articles'}
                  {query.q ? ` matching “${query.q}”` : ''}
                </p>
                {filtered && (
                  <Link href="/news" className="text-link">
                    Clear filters
                  </Link>
                )}
              </div>
              {hub.items.length ? (
                <div className="grid-3 news-results">
                  {hub.items
                    .filter((v) => v.slug !== hub.featured?.slug)
                    .map((item) => (
                      <NewsStory key={item.slug} item={item} />
                    ))}
                </div>
              ) : (
                <EmptyState
                  title={filtered ? 'No matching news found.' : 'No news published yet.'}
                  action={
                    filtered ? (
                      <Button asChild variant="secondary">
                        <Link href="/news">View all updates</Link>
                      </Button>
                    ) : (
                      <Button asChild variant="secondary">
                        <Link href="/contact">Contact the college</Link>
                      </Button>
                    )
                  }
                >
                  {filtered
                    ? 'Try another keyword or clear your filters.'
                    : 'College news and notices will appear here after publication.'}
                </EmptyState>
              )}
              {hub.pages > 1 && (
                <Pagination
                  page={hub.page}
                  pages={hub.pages}
                  href={(page) => newsHref(query, { page })}
                />
              )}
            </>
          )}
          <div className="news-contact">
            <h3>Have a question?</h3>
            <p>Get in touch for information about academics or admissions.</p>
            <Link href="/contact" className="text-link">
              Contact the college <ArrowUpRight size={18} aria-hidden />
            </Link>
          </div>
        </ReactiveCollection>
      </SectionContainer>
    </>
  );
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return collectionMetadata(baseMetadata, await searchParams);
}
