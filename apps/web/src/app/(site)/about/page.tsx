import Link from 'next/link';
import { ArrowUpRight, BookOpen, Users, MessageCircle } from 'lucide-react';
import { getPublicAbout } from '@/repositories/about';
import { getPublicShell } from '@/repositories/public-site';
import { AcademicGraphic } from '@/components/sections/academic-graphic';
import { LeadershipProfile } from '@/components/sections/leadership-profile';
import {
  Breadcrumbs,
  SectionContainer,
  SectionHeading,
  FeatureCard,
  EmptyState,
} from '@/components/ui/primitives';
import { ImageWrapper } from '@/components/ui/image-wrapper';
import { RetryPanel } from '@/components/ui/site-feedback';
import { Button } from '@/components/ui/button';
import { pageMetadata } from '@/lib/seo';
import { env } from '@/lib/env';
import { getSourceMedia } from '@/repositories/source-media';
export const metadata = pageMetadata(
  'About Scott',
  'Explore the college story, approved leadership information and ways to learn more about The Scott Science College.',
  '/about',
);
export default async function AboutPage() {
  const [data, site, media] = await Promise.all([
    getPublicAbout(),
    getPublicShell(),
    getSourceMedia(),
  ]);
  const c = data.content;
  const structured = {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    name: 'About The Scott Science College',
    url: `${env().APP_URL}/about`,
    ...(site.organization ? { mainEntity: { '@type': 'Organization', ...site.organization } } : {}),
  };
  const groups = [
    { key: 'board', variant: 'director', title: 'Board of directors' },
    { key: 'administration', variant: 'administration', title: 'Administration' },
    { key: 'coordination', variant: 'coordinator', title: 'Academic coordinators' },
  ] as const;
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, '\\u003c') }}
      />
      <section className="about-hero surface">
        <div className="shell">
          <Breadcrumbs items={[{ label: 'About' }]} />
          <div className="about-hero-grid">
            <div>
              <p className="eyebrow">The Scott Science College</p>
              <h1>About Scott.</h1>
              <p className="lead">
                {c?.introduction ??
                  'Get to know the college, explore academic information and find the right person to answer your questions.'}
              </p>
              {c?.location && <p>{c.location}</p>}
              <Button asChild>
                <Link href="/academics">
                  Explore academics <ArrowUpRight size={18} aria-hidden />
                </Link>
              </Button>
            </div>
            <figure className="about-visual">
              {data.image ? (
                <ImageWrapper {...data.image} priority sizes="(max-width: 767px) 100vw, 42vw" />
              ) : (
                <AcademicGraphic />
              )}
              {(data.image ? c?.campusCaption : true) && (
                <figcaption>
                  {data.image
                    ? c?.campusCaption
                    : 'An illustration of discovery. Campus photography awaits approval.'}
                </figcaption>
              )}
            </figure>
          </div>
        </div>
      </section>
      <nav className="about-index" aria-label="On this page">
        <div className="shell">
          <a href="#story">Our story</a>
          <a href="#purpose">Mission & vision</a>
          <a href="#environment">Academic environment</a>
          <a href="#leadership">Leadership</a>
          <a href="#next-step">Your next step</a>
        </div>
      </nav>
      {data.unavailable && (
        <div className="shell page-content">
          <RetryPanel />
        </div>
      )}
      <SectionContainer id="story">
        <div className="narrative-row">
          <div>
            <p className="eyebrow">01 / Our story</p>
            <h2>
              A closer look
              <br />
              at Scott.
            </h2>
            {c?.establishedYear && <p>Established {c.establishedYear}</p>}
          </div>
          <div className="narrative-copy">
            {c?.story ? (
              <p className="prose">{c.story}</p>
            ) : (
              <>
                <p className="lead">
                  The college story will be shared here once its history is confirmed.
                </p>
                <p>
                  In the meantime, explore academic information or get in touch with a question
                  about the college.
                </p>
                <Link href="/contact" className="text-link">
                  Contact the college <ArrowUpRight size={18} aria-hidden />
                </Link>
              </>
            )}
          </div>
        </div>
      </SectionContainer>
      <SectionContainer id="purpose" className="surface">
        <SectionHeading eyebrow="02 / Purpose" title="Mission, vision & values." />
        <div className="purpose-grid">
          <article>
            <p className="eyebrow">Mission</p>
            <h3>Our purpose</h3>
            <p className="prose">
              {c?.mission ?? 'The official mission statement awaits college confirmation.'}
            </p>
          </article>
          <article>
            <p className="eyebrow">Vision</p>
            <h3>Our direction</h3>
            <p className="prose">
              {c?.vision ?? 'The official vision statement awaits college confirmation.'}
            </p>
          </article>
        </div>
        {!!c?.values.length && (
          <div className="grid-3 about-values">
            {c.values.map((value, i) => (
              <FeatureCard
                key={value.title}
                title={value.title}
                index={String(i + 1).padStart(2, '0')}
              >
                {value.description}
              </FeatureCard>
            ))}
          </div>
        )}
      </SectionContainer>
      <SectionContainer id="environment">
        {media.laboratory && (
          <figure className="source-laboratory">
            <ImageWrapper
              {...media.laboratory}
              alt="Scott students carrying out practical laboratory work and using a microscope"
            />
            <figcaption>Practical learning at Scott.</figcaption>
          </figure>
        )}
        <div className="narrative-row">
          <div>
            <p className="eyebrow">03 / Academic environment</p>
            <h2>
              Where learning
              <br />
              takes shape.
            </h2>
          </div>
          <div className="narrative-copy">
            <p className="prose">
              {c?.environment ??
                'Campus and facilities information will be added after review. Contact the college for current information or to ask about a visit.'}
            </p>
            <Link href="/academics" className="text-link">
              View academic information <ArrowUpRight size={18} aria-hidden />
            </Link>
          </div>
        </div>
        {!!c?.facilities.length && (
          <div className="grid-3 about-values">
            {c.facilities.map((value) => (
              <FeatureCard key={value.title} title={value.title}>
                {value.description}
              </FeatureCard>
            ))}
          </div>
        )}
      </SectionContainer>
      <SectionContainer id="leadership" className="surface">
        <SectionHeading
          eyebrow="04 / People"
          title="College leadership."
          description="Meet the people supporting the college and its academic community."
          href="/faculty"
          linkLabel="Explore faculty"
        />
        {media.community && (
          <figure className="source-community">
            <ImageWrapper
              {...media.community}
              alt="Group portrait of the Scott college community"
            />
            <figcaption>The Scott college community.</figcaption>
          </figure>
        )}
        {data.profiles.length ? (
          groups.map((group) => {
            const profiles = data.profiles.filter((v) => v.group === group.key);
            return (
              profiles.length > 0 && (
                <section key={group.key} className="leadership-group" aria-label={group.title}>
                  <h3>{group.title}</h3>
                  <div className={`people-grid people-grid--${group.variant}`}>
                    {profiles.map((profile) => (
                      <LeadershipProfile
                        key={profile.slug}
                        profile={profile}
                        variant={group.variant}
                        headingLevel="h4"
                      />
                    ))}
                  </div>
                </section>
              )
            );
          })
        ) : (
          <EmptyState title="Leadership profiles are awaiting confirmation.">
            Names, roles and qualifications will appear here after college approval.
          </EmptyState>
        )}
      </SectionContainer>
      {c?.commitment && (
        <SectionContainer>
          <div className="narrative-row">
            <div>
              <p className="eyebrow">Our commitment</p>
              <h2>For our students.</h2>
            </div>
            <div className="narrative-copy">
              <p className="prose">{c.commitment}</p>
            </div>
          </div>
        </SectionContainer>
      )}
      <SectionContainer id="next-step">
        <SectionHeading
          eyebrow="Continue exploring"
          title="Find your way forward."
          description="Academic information, people and answers—all a step away."
        />
        <div className="grid-3">
          {[
            {
              title: 'Academic information',
              copy: 'Explore published programs and academic details.',
              href: '/academics',
              icon: BookOpen,
            },
            {
              title: 'Meet the faculty',
              copy: 'Find approved public faculty information.',
              href: '/faculty',
              icon: Users,
            },
            {
              title: 'Start a conversation',
              copy: 'Send your question through the college inquiry form.',
              href: '/contact',
              icon: MessageCircle,
            },
          ].map(({ title, copy, href, icon: Icon }) => (
            <article className="explore-card" key={href}>
              <Icon size={26} aria-hidden />
              <h3>
                <Link href={href}>
                  {title} <ArrowUpRight size={20} aria-hidden />
                </Link>
              </h3>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </SectionContainer>
    </>
  );
}
