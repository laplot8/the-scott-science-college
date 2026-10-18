import Link from 'next/link';
import { notFound } from 'next/navigation';
import { pageMetadata } from '@/lib/seo';
import { getPublicSite } from '@/repositories/public-site';
import {
  Breadcrumbs,
  EmptyState,
  NewsCard,
  ProgramCard,
  GalleryCard,
  PersonCard,
  SectionHeading,
} from '@/components/ui/primitives';
import { RetryPanel } from '@/components/ui/site-feedback';
import { FaqPreview } from '@/components/sections/faq-preview';
import { Button } from '@/components/ui/button';
const pages = {
  about: { title: 'About Scott', description: 'Get to know The Scott Science College.' },
  academics: {
    title: 'Academics',
    description: 'Explore published program information and ask about current offerings.',
  },
  admissions: {
    title: 'Admissions',
    description: 'Ask about current admissions, eligibility and timelines.',
  },
  news: {
    title: 'News & notices',
    description: 'Published college news and public announcements.',
  },
  gallery: { title: 'Gallery', description: 'Approved campus photographs and college stories.' },
  faculty: { title: 'People at Scott', description: 'Reviewed public profiles from the college.' },
  faq: {
    title: 'Common questions',
    description: 'Guidance on exploring programs and contacting Scott.',
  },
} as const;
type Section = keyof typeof pages;
function isSection(value: string): value is Section {
  return Object.hasOwn(pages, value);
}
export async function generateMetadata({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!isSection(section)) return {};
  const p = pages[section];
  return pageMetadata(p.title, p.description, `/${section}`);
}
export default async function Destination({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!isSection(section)) notFound();
  const p = pages[section];
  const data = await getPublicSite();
  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: p.title }]} />
      <p className="eyebrow">The Scott Science College</p>
      <h1>{p.title}</h1>
      <p>{p.description}</p>
      {section === 'about' && (
        <div className="card narrow">
          <h2>A thoughtful introduction.</h2>
          <p>
            The college’s history and institutional information are being reviewed. Contact Scott to
            learn more or ask about a visit.
          </p>
          <Button asChild variant="outline">
            <Link href="/contact">Ask about the college</Link>
          </Button>
        </div>
      )}
      {section === 'admissions' && (
        <div className="card narrow">
          <h2>Start with the right information.</h2>
          <p>
            Online applications are not available here yet. Confirm current openings, requirements,
            fees and deadlines with the college before applying.
          </p>
          <ol>
            <li>
              Explore published <Link href="/academics">program information</Link>.
            </li>
            <li>
              <Link href="/contact">Send your admissions questions</Link> to the college.
            </li>
            <li>Wait for confirmation of the next steps.</li>
          </ol>
          <Button asChild>
            <Link href="/contact">Ask about admissions</Link>
          </Button>
        </div>
      )}
      {section === 'faq' && (
        <div className="narrow">
          <FaqPreview />
        </div>
      )}
      {['academics', 'news', 'gallery', 'faculty'].includes(section) && (
        <section className="section">
          {data.unavailable ? (
            <RetryPanel />
          ) : (
            <>
              {section === 'academics' &&
                (data.programs.length ? (
                  <div className="grid-3">
                    {data.programs.map((item) => (
                      <ProgramCard key={item.slug} item={item} />
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="Current program details are being reviewed."
                    action={
                      <Link className="text-link" href="/contact">
                        Ask about a program
                      </Link>
                    }
                  >
                    Speak with the college for the latest offerings and entry requirements.
                  </EmptyState>
                ))}
              {section === 'news' && (
                <>
                  {data.notices.length > 0 && (
                    <>
                      <SectionHeading title="Public notices" />
                      <div className="grid-2">
                        {data.notices.map((n) => (
                          <article key={n.id} className="card">
                            <h3>{n.title}</h3>
                            <p className="prose">{n.body}</p>
                          </article>
                        ))}
                      </div>
                    </>
                  )}
                  {data.news.length ? (
                    <div className="grid-3">
                      {data.news.map((item) => (
                        <NewsCard key={item.slug} item={item} />
                      ))}
                    </div>
                  ) : (
                    <EmptyState title="No news published yet.">
                      Check back for college announcements and new stories.
                    </EmptyState>
                  )}
                </>
              )}
              {section === 'gallery' &&
                (data.albums.length ? (
                  <div className="grid-3">
                    {data.albums.map((item) => (
                      <GalleryCard key={item.slug} item={item} />
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="Campus photographs are being reviewed."
                    action={
                      <Link className="text-link" href="/contact">
                        Ask about a campus visit
                      </Link>
                    }
                  >
                    Approved photographs and stories will appear here.
                  </EmptyState>
                ))}
              {section === 'faculty' &&
                (data.people.length ? (
                  <div className="grid-3">
                    {data.people.map((item) => (
                      <PersonCard key={item.slug} item={item} />
                    ))}
                  </div>
                ) : (
                  <EmptyState title="Public profiles are being reviewed.">
                    Contact the college for current faculty and leadership information.
                  </EmptyState>
                ))}
            </>
          )}
        </section>
      )}
    </div>
  );
}
