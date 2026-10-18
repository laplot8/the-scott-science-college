import Link from 'next/link';
import { BookOpen, Search, ArrowUpRight } from 'lucide-react';
import { pageMetadata, collectionMetadata } from '@/lib/seo';
import { env } from '@/lib/env';
import { Breadcrumbs, EmptyState, Pagination, TextField } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { RetryPanel } from '@/components/ui/site-feedback';
import { AcademicProgramCard } from '@/components/sections/program-card';
import { programQuerySchema, programHref } from '@/lib/content/programs';
import { getProgramHub, academicsSettingSchema } from '@/repositories/programs';
import { approvedSetting } from '@/repositories/public-site';
import { ReactiveCollection } from '@/components/sections/reactive-collection';
const baseMetadata = pageMetadata(
  'Academics & programs',
  'Explore Scott’s intermediate, associate and undergraduate programs with short subject introductions.',
  '/academics',
);
export default async function Academics({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams,
    parsed = programQuerySchema.safeParse(raw);
  const query = parsed.success ? parsed.data : programQuerySchema.parse({});
  let hub: Awaited<ReturnType<typeof getProgramHub>> = {
      items: [],
      categories: [],
      total: 0,
      page: 1,
      pages: 1,
      limit: query.limit,
    },
    scholarship: string | undefined,
    unavailable = false;
  try {
    hub = await getProgramHub(query);
    scholarship = (await approvedSetting('academicsContent', academicsSettingSchema))
      ?.scholarshipNote;
  } catch {
    unavailable = true;
  }
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Academics & programs',
    url: new URL('/academics', env().APP_URL).href,
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
      <section className="academics-hero">
        <div className="shell">
          <Breadcrumbs items={[{ label: 'Academics' }]} />
          <p className="eyebrow">Find your direction</p>
          <div className="page-hero-split">
            <h1>
              Make room
              <br />
              for what’s next.
            </h1>
            <p>Explore our programs and the subjects you want to study. Then ask your questions.</p>
          </div>
          <div className="academics-hero-line">
            <BookOpen size={23} strokeWidth={1} aria-hidden />
            <span>Programs · Subjects · Your next step</span>
            <Link href="/contact?category=programs">
              Talk to the college <ArrowUpRight size={18} aria-hidden />
            </Link>
          </div>
        </div>
      </section>
      <section className="shell section academics-hub" aria-labelledby="program-list-title">
        <ReactiveCollection summary={`${hub.total} programs found`}>
          <form className="program-search" action="/academics" method="get">
            <label htmlFor="program-search">Search programs</label>
            <div>
              <Search size={20} aria-hidden />
              <TextField
                id="program-search"
                type="search"
                name="q"
                maxLength={100}
                defaultValue={query.q}
                placeholder="Program name or subject"
              />
              <Button nativeSubmit type="submit">
                Search
              </Button>
            </div>
            {query.category && <input type="hidden" name="category" value={query.category} />}
            <input type="hidden" name="limit" value={query.limit} />
          </form>
          {hub.categories.length > 0 && (
            <nav className="category-tabs" aria-label="Program categories">
              <Link
                href={programHref(query, { category: '', page: 1 })}
                aria-current={!query.category ? 'page' : undefined}
              >
                All programs
              </Link>
              {hub.categories.map((v) => (
                <Link
                  key={v.value}
                  href={programHref(query, { category: v.value as typeof query.category, page: 1 })}
                  aria-current={query.category === v.value ? 'page' : undefined}
                >
                  {v.label}
                </Link>
              ))}
            </nav>
          )}
          {(query.q || query.category) && (
            <Link className="text-link clear-program-filters" href="/academics">
              Clear filters
            </Link>
          )}
          <div className="news-results-heading">
            <h2 id="program-list-title">A path to explore.</h2>
            {hub.total > 0 && (
              <p>
                {hub.total} {hub.total === 1 ? 'program' : 'programs'}
              </p>
            )}
          </div>
          {!parsed.success ? (
            <div role="alert" className="notice">
              <p>These program filters are not valid.</p>
              <Link href="/academics">Reset program filters</Link>
            </div>
          ) : unavailable ? (
            <RetryPanel title="Program information is temporarily unavailable" />
          ) : hub.items.length ? (
            <>
              <div className="academic-grid">
                {hub.items.map((item) => (
                  <AcademicProgramCard key={item.slug} item={item} />
                ))}
              </div>
              {hub.pages > 1 && (
                <Pagination
                  page={hub.page}
                  pages={hub.pages}
                  href={(page) => programHref(query, { page })}
                />
              )}
            </>
          ) : (
            <EmptyState
              headingLevel={3}
              title={
                query.q || query.category
                  ? 'No programs match your search.'
                  : 'Current program details are being reviewed.'
              }
              action={
                <Button asChild variant="secondary">
                  <Link
                    href={query.q || query.category ? '/academics' : '/contact?category=programs'}
                  >
                    {query.q || query.category ? 'View all programs' : 'Ask about a program'}
                  </Link>
                </Button>
              }
            >
              {query.q || query.category
                ? 'Try another program name or subject, or clear the filters.'
                : 'Contact the college for confirmed current offerings and entry requirements.'}
            </EmptyState>
          )}
          {scholarship && (
            <aside className="scholarship-note">
              <h3>Scholarship information</h3>
              <p>{scholarship}</p>
            </aside>
          )}
          <div className="program-guidance">
            <div>
              <p className="eyebrow">A considered next step</p>
              <h2>
                Questions are
                <br />a good beginning.
              </h2>
            </div>
            <div>
              <p>
                Confirm your program choice, eligibility and current intake with the college before
                applying.
              </p>
              <Button asChild>
                <Link href="/contact?category=admissions">
                  Ask about admissions <ArrowUpRight size={17} aria-hidden />
                </Link>
              </Button>
            </div>
          </div>
        </ReactiveCollection>
      </section>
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
