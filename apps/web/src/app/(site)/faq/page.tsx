import Link from 'next/link';
import { z } from '@/lib/validation/runtime';
import { approvedFaqs } from '@/repositories/website-records';
import { faqCategories, helpfulLinks } from '@/lib/content/website-records';
import { TextField, Select, FormField, EmptyState } from '@/components/ui/primitives';
import { PageIntro } from '@/components/ui/page-intro';
import { Button } from '@/components/ui/button';
import { RetryPanel } from '@/components/ui/site-feedback';
import { pageMetadata } from '@/lib/seo';
import { ReactiveCollection } from '@/components/sections/reactive-collection';
const querySchema = z
  .object({
    q: z.string().trim().max(100).default(''),
    category: z.enum(['', 'admissions', 'academics', 'scholarships', 'campus', 'help']).default(''),
    question: z
      .string()
      .max(120)
      .regex(/^[a-z0-9-]*$/)
      .default(''),
  })
  .strict();
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ searchParams }: Props) {
  const query = await searchParams;
  return {
    ...pageMetadata(
      'Frequently asked questions',
      'Find approved answers about admissions, programs and using the college website.',
      '/faq',
    ),
    ...(Object.keys(query).length ? { robots: { index: false, follow: true } } : {}),
  };
}
export default async function FaqPage({ searchParams }: Props) {
  const parsed = querySchema.safeParse(await searchParams),
    query = parsed.success ? parsed.data : { q: '', category: '', question: '' };
  let rows: Awaited<ReturnType<typeof approvedFaqs>> | null;
  try {
    rows = await approvedFaqs();
  } catch {
    rows = null;
  }
  const matches =
    rows?.filter(
      (v) =>
        (!query.category || v.category === query.category) &&
        query.q
          .toLocaleLowerCase()
          .split(/\s+/)
          .every((word) => `${v.title} ${v.answer}`.toLocaleLowerCase().includes(word)),
    ) ?? [];
  return (
    <div className="shell page-content faq-page">
      <PageIntro
        breadcrumbs={[{ label: 'Common questions' }]}
        eyebrow="Clear guidance"
        title="Frequently asked questions."
      >
        <p className="prose">
          Find reviewed answers, explore <Link href="/academics">programs</Link> or read{' '}
          <Link href="/admissions">admissions guidance</Link>. For an answer specific to your
          circumstances, <Link href="/contact">contact the college</Link>.
        </p>
      </PageIntro>
      <ReactiveCollection summary={`${matches.length} answers found`}>
        <form className="directory-filters" action="/faq">
          <FormField id="faq-q" label="Search questions">
            <TextField id="faq-q" name="q" type="search" defaultValue={query.q} maxLength={100} />
          </FormField>
          <FormField id="faq-category" label="Question category">
            <Select id="faq-category" name="category" defaultValue={query.category}>
              <option value="">All categories</option>
              {Object.entries(faqCategories).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </Select>
          </FormField>
          <Button nativeSubmit type="submit">
            Find answers
          </Button>
          <Link href="/faq">Clear search</Link>
        </form>
        {!parsed.success && (
          <p role="alert">Use a valid category and a search of up to 100 characters.</p>
        )}
        <nav className="faq-categories" aria-label="FAQ categories">
          {Object.entries(faqCategories).map(([category, label]) => (
            <Link
              key={category}
              href={`/faq?category=${category}&q=${encodeURIComponent(query.q)}#faq-results`}
              aria-current={query.category === category ? 'page' : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div id="faq-results" tabIndex={-1}>
          {rows === null ? (
            <RetryPanel title="Questions are temporarily unavailable" />
          ) : !matches.length ? (
            <EmptyState
              headingLevel={2}
              title={rows.length ? 'No matching answers' : 'Answers are being reviewed'}
              action={<Link href="/contact">Ask a question</Link>}
            >
              {rows.length
                ? 'Try another search or category, or ask the college directly.'
                : 'Approved answers will appear here after review. Please confirm eligibility, scholarships, facilities and affiliations with the college.'}
            </EmptyState>
          ) : (
            Object.entries(faqCategories).map(([category, label]) => {
              const items = matches.filter((v) => v.category === category);
              return items.length ? (
                <section
                  className="faq-section"
                  key={category}
                  aria-labelledby={`category-${category}`}
                >
                  <h2 id={`category-${category}`}>{label}</h2>
                  <div className="accordion">
                    {items.map((item) => (
                      <details
                        id={`question-${item.slug}`}
                        key={item.slug}
                        open={query.question === item.slug}
                      >
                        <summary>{item.title}</summary>
                        <div className="accordion-body">
                          <p className="preserve-lines">{item.answer}</p>
                          {item.links.map((href) => (
                            <p key={href}>
                              <Link href={href}>{helpfulLinks[href]}</Link>
                            </p>
                          ))}
                          <Link href={`/faq?question=${item.slug}#question-${item.slug}`}>
                            Link to this answer
                          </Link>
                        </div>
                      </details>
                    ))}
                  </div>
                </section>
              ) : null;
            })
          )}
        </div>
      </ReactiveCollection>
    </div>
  );
}
