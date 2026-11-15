import Link from 'next/link';
import { ArrowRight, ArrowUpRight, GraduationCap, BriefcaseBusiness } from 'lucide-react';
import { env } from '@/lib/env';
import { directoryQuerySchema, leadershipGroups, vacancyCategories } from '@/lib/content/directory';
import { facultyHub, careersHub } from '@/repositories/directory';
import { Breadcrumbs, EmptyState, Pagination, TextField, Select } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { RetryPanel } from '@/components/ui/site-feedback';
import { LeadershipProfileGrid } from './leadership-profile';
import { VacancyCard } from './vacancy-card';
import { ReactiveCollection } from './reactive-collection';
export async function PublicDirectory({
  kind,
  searchParams,
}: {
  kind: 'faculty' | 'careers';
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const faculty = kind === 'faculty',
    parsed = directoryQuerySchema.safeParse(await searchParams),
    query = parsed.success ? parsed.data : directoryQuerySchema.parse({});
  const data = await (
    faculty
      ? facultyHub(query).then((v) => ({ kind: 'faculty' as const, ...v }))
      : careersHub(query).then((v) => ({ kind: 'careers' as const, ...v }))
  ).catch(() => null);
  const facets =
    data?.kind === 'faculty'
      ? data.departments.map((v) => ({ value: v, label: v }))
      : data?.kind === 'careers'
        ? data.categories.map((v) => ({ value: v, label: vacancyCategories[v] }))
        : [];
  const href = (page: number) =>
    `/${kind}?${new URLSearchParams({ q: query.q, [faculty ? 'department' : 'category']: faculty ? query.department : query.category, page: String(page), limit: String(query.limit) })}`;
  const structured =
    data?.kind === 'faculty' && data.items.length
      ? {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          itemListElement: data.items.map((v, i) => ({
            '@type': 'ListItem',
            position: (data.page - 1) * query.limit + i + 1,
            item: {
              '@type': 'Person',
              name: v.title,
              ...(v.position !== 'Faculty member' ? { jobTitle: v.position } : {}),
              ...(v.specialty ? { knowsAbout: v.specialty } : {}),
              url: new URL(`${href(data.page)}#${v.slug}`, env().APP_URL).href,
              ...(v.image ? { image: new URL(v.image.src, env().APP_URL).href } : {}),
            },
          })),
        }
      : null;
  return (
    <>
      <section className="directory-hero">
        <div className="shell">
          <Breadcrumbs items={[{ label: faculty ? 'Faculty & leadership' : 'Careers' }]} />
          <div className="directory-hero-grid">
            <div>
              <p className="eyebrow">
                The Scott Science College · {faculty ? 'Our people' : 'Careers'}
              </p>
              <h1>
                {faculty ? 'People who make' : 'Bring your curiosity.'}
                <br />
                <em>{faculty ? 'learning possible.' : 'Explore what’s next.'}</em>
              </h1>
            </div>
            <div className="directory-hero-note">
              {faculty ? (
                <GraduationCap size={40} strokeWidth={1} aria-hidden />
              ) : (
                <BriefcaseBusiness size={40} strokeWidth={1} aria-hidden />
              )}
              <p>
                {faculty
                  ? 'Meet the people who support learning at Scott. Explore college leadership, teaching and academic support.'
                  : 'Explore current college opportunities. Read the role, location, requirements and deadline before making your next step.'}
              </p>
              <a href="#directory-results" className="text-link">
                {faculty ? 'Meet the academic community' : 'Current opportunities'}{' '}
                <ArrowRight size={17} aria-hidden />
              </a>
            </div>
          </div>
        </div>
      </section>
      <section id="directory-results" className="shell section" aria-labelledby="directory-title">
        <ReactiveCollection
          summary={
            data
              ? `${data.total} ${faculty ? 'profiles' : 'opportunities'} found`
              : 'Directory temporarily unavailable'
          }
          paginationFocusTargetId="directory-title"
          paginationScrollBehavior="smooth"
        >
          <div className="section-heading">
            <div>
              <p className="eyebrow">
                {faculty ? 'Academic community' : 'Make an informed next step'}
              </p>
              <h2 id="directory-title" tabIndex={-1}>
                {faculty ? 'Get to know our people.' : 'Current opportunities.'}
              </h2>
            </div>
            {faculty && (
              <Link className="text-link" href="/academics">
                Explore programs <ArrowUpRight size={17} aria-hidden />
              </Link>
            )}
          </div>
          {!parsed.success && (
            <p role="alert" className="notice error">
              Check your search or filter. <Link href={`/${kind}`}>Reset filters</Link>
            </p>
          )}
          {facets.length > 0 && (
            <form action={`/${kind}`} method="get" className="directory-filters">
              <div>
                <label htmlFor="directory-search">
                  {faculty ? 'Find a name or subject' : 'Search current roles'}
                </label>
                <TextField
                  id="directory-search"
                  name="q"
                  type="search"
                  maxLength={100}
                  defaultValue={query.q}
                />
              </div>
              {facets.length > 1 && (
                <div>
                  <label htmlFor="directory-filter">
                    {faculty ? 'Team or department' : 'Category'}
                  </label>
                  <Select
                    id="directory-filter"
                    name={faculty ? 'department' : 'category'}
                    defaultValue={faculty ? query.department : query.category}
                  >
                    <option value="">{faculty ? 'All teams' : 'All categories'}</option>
                    {facets.map((v) => (
                      <option key={v.value} value={v.value}>
                        {v.label}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
              <Button nativeSubmit type="submit">
                {faculty ? 'Find profiles' : 'Find opportunities'}{' '}
                <ArrowRight size={17} aria-hidden />
              </Button>
              {(query.q || query.department || query.category) && (
                <Link href={`/${kind}`}>Clear filters</Link>
              )}
            </form>
          )}
          {!data ? (
            <RetryPanel />
          ) : data.items.length ? (
            <>
              <p className="directory-count">
                {data.total}{' '}
                {faculty
                  ? `${data.total === 1 ? 'profile' : 'profiles'}`
                  : `current ${data.total === 1 ? 'opportunity' : 'opportunities'}`}
              </p>
              {data.kind === 'faculty' ? (
                <>
                  {Object.entries(leadershipGroups).map(([group, label]) => {
                    const members = data.items.filter((v) => v.group === group);
                    return members.length ? (
                      <section key={group} className="directory-group" aria-label={label}>
                        <h2>{label}</h2>
                        <LeadershipProfileGrid profiles={members} />
                      </section>
                    ) : null;
                  })}
                  {data.items.some((v) => !v.group) && (
                    <section className="directory-group" aria-label="Faculty and staff">
                      <h2>Faculty & staff</h2>
                      <LeadershipProfileGrid profiles={data.items.filter((v) => !v.group)} />
                    </section>
                  )}
                </>
              ) : (
                <div className="vacancy-grid">
                  {data.items.map((item) => (
                    <VacancyCard key={item.slug} item={item} />
                  ))}
                </div>
              )}
              {data.pages > 1 && <Pagination page={data.page} pages={data.pages} href={href} />}
            </>
          ) : (
            <EmptyState
              title={
                facets.length
                  ? faculty
                    ? 'No matching profiles'
                    : 'No matching openings'
                  : faculty
                    ? 'Faculty profiles are being confirmed'
                    : 'No current openings'
              }
              action={
                <Link href={facets.length ? `/${kind}` : '/contact?category=general#inquiry'}>
                  {facets.length
                    ? 'Clear filters'
                    : faculty
                      ? 'Ask about a department'
                      : 'Ask a recruitment question'}
                </Link>
              }
            >
              {facets.length
                ? 'Try another search or filter.'
                : faculty
                  ? 'Current appointments and public profiles are under review. Contact the college for faculty guidance.'
                  : 'There are no approved open vacancies published at the moment. Ask the college about recruitment. Please keep CVs and identity documents out of the general inquiry form.'}
            </EmptyState>
          )}
        </ReactiveCollection>
      </section>
      <section className="directory-closing">
        <div className="shell">
          <p className="eyebrow">
            {faculty ? 'A conversation about learning' : 'Before you take the next step'}
          </p>
          <h2>
            {faculty ? 'Good questions.' : 'Know the role.'}
            <br />
            {faculty ? 'A clearer direction.' : 'Ask the right questions.'}
          </h2>
          <p>
            {faculty
              ? 'Ask about teaching, subject choices and academic support as you explore your next step.'
              : 'Ask about the campus and recruitment process where you need clarity. A general inquiry is a question, not a job application. Share documents only through a process confirmed by the college.'}
          </p>
          <Button asChild variant="outline" appearance={faculty ? 'institutional' : undefined}>
            <Link href="/contact?category=general#inquiry">
              Contact the institution <ArrowUpRight size={17} aria-hidden />
            </Link>
          </Button>
        </div>
      </section>
      {structured && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, '\u003c') }}
        />
      )}
    </>
  );
}
