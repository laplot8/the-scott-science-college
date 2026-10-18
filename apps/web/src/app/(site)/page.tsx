import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { pageMetadata } from '@/lib/seo';
import { getPublicSite } from '@/repositories/public-site';
import { Button } from '@/components/ui/button';
import {
  SectionContainer,
  SectionHeading,
  FeatureCard,
  ProgramCard,
  GalleryCard,
  PersonCard,
  NewsCard,
  EmptyState,
} from '@/components/ui/primitives';
import { RetryPanel } from '@/components/ui/site-feedback';
import { AcademicGraphic } from '@/components/sections/academic-graphic';
import { ImageWrapper } from '@/components/ui/image-wrapper';
import { FaqPreview } from '@/components/sections/faq-preview';
import { getSourceMedia } from '@/repositories/source-media';
import { CampusCarousel, type CampusSlide } from '@/components/sections/campus-carousel';
export const metadata = pageMetadata(
  'Home',
  'Discover The Scott Science College. Explore academic information, admissions guidance, campus stories and college news.',
  '/',
);
export default async function Home() {
  const [data, media] = await Promise.all([getPublicSite(), getSourceMedia()]);
  const slides: CampusSlide[] = [];
  if (data.hero)
    slides.push({
      image: data.hero,
      label: 'Life at Scott',
      heading: data.home?.heroCaption ?? 'A closer look at college life.',
      href: '/gallery',
      action: 'Explore the gallery',
    });
  if (media.laboratory)
    slides.push({
      image: media.laboratory,
      label: 'Academics',
      heading: 'Find your academic direction.',
      href: '/academics',
      action: 'Explore programs',
    });
  if (media.community)
    slides.push({
      image: media.community,
      label: 'Your next chapter',
      heading: 'Begin with a conversation.',
      href: '/admissions',
      action: 'Admissions guidance',
    });
  if (data.news.find((item) => item.image)) {
    const article = data.news.find((item) => item.image)!;
    slides.push({
      image: article.image!,
      label: 'From the college',
      heading: article.title,
      href: `/news/${article.slug}`,
      action: 'Read the update',
    });
  }
  return (
    <>
      {data.organization && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'CollegeOrUniversity',
              ...data.organization,
            }).replace(/</g, '\\u003c'),
          }}
        />
      )}
      <section className="hero home-hero">
        <div className="shell">
          <div className="hero-grid">
            <div className="hero-copy">
              <p className="eyebrow hero-eyebrow">
                <span aria-hidden />
                The Scott Science College
              </p>
              <h1>
                Your next chapter.
                <br />
                <span>Start with Scott.</span>
              </h1>
              <p>
                Explore your academic interests. Ask the questions that matter. Take a considered
                step towards what comes next.
              </p>
              <div className="button-row">
                <Button asChild>
                  <Link href="/academics">
                    Explore Programs
                    <ArrowUpRight size={18} aria-hidden />
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/admissions">
                    Admissions
                    <ArrowUpRight size={18} aria-hidden />
                  </Link>
                </Button>
              </div>
              <Link className="hero-note text-link" href="#discover-scott">
                Discover life at Scott <span aria-hidden>↓</span>
              </Link>
            </div>
            {slides.length ? <CampusCarousel slides={slides} /> : <AcademicGraphic />}
          </div>
          <div className="hero-bottom">
            <Link href="/academics">
              <span>
                <small>01 / Explore</small>Academic pathways
              </span>
              <ArrowUpRight size={18} aria-hidden />
            </Link>
            <Link href="/admissions">
              <span>
                <small>02 / Prepare</small>Your admissions guide
              </span>
              <ArrowUpRight size={18} aria-hidden />
            </Link>
            <Link href="/contact">
              <span>
                <small>03 / Connect</small>Talk to the college
              </span>
              <ArrowUpRight size={18} aria-hidden />
            </Link>
          </div>
        </div>
      </section>
      <SectionContainer id="discover-scott" className="home-introduction">
        <div className="intro-grid">
          <div>
            <p className="eyebrow">Welcome to Scott</p>
            <p className="intro-aside">
              Your interests.
              <br />
              Your questions.
              <br />
              Your next step.
            </p>
            <Link className="text-link" href="/about">
              Get to know the college
              <ArrowUpRight size={18} aria-hidden />
            </Link>
          </div>
          <div>
            <h2>
              A new beginning.
              <br />A thoughtful choice.
            </h2>
            <p>
              {data.home?.introduction ??
                'Choosing a college starts with understanding your options. Discover academic information, follow college updates, and speak with Scott about the questions that shape your decision.'}
            </p>
          </div>
        </div>
      </SectionContainer>
      {data.home?.features.length ? (
        <SectionContainer className="home-learning surface">
          <div className="learning-layout">
            {media.laboratory && (
              <figure className="learning-photograph">
                <ImageWrapper {...media.laboratory} eager sizes="(max-width: 767px) 100vw, 48vw" />
                <figcaption>
                  Practical learning at Scott.
                  <Link href="/gallery/scott-learning">
                    Explore the album <ArrowUpRight size={16} aria-hidden />
                  </Link>
                </figcaption>
              </figure>
            )}
            <div className="learning-copy">
              <SectionHeading eyebrow="Why Scott" title="The details that make a difference." />
              <div className="learning-features">
                {data.home.features.map((f, i) => (
                  <FeatureCard key={f.title} title={f.title} index={`0${i + 1}`}>
                    {f.description}
                  </FeatureCard>
                ))}
              </div>
              <Link href="/about#environment" className="text-link">
                Explore the learning environment <ArrowUpRight size={18} aria-hidden />
              </Link>
            </div>
          </div>
        </SectionContainer>
      ) : null}
      <SectionContainer className="home-programs">
        <SectionHeading
          eyebrow="Academics"
          title="Find your direction."
          href="/academics"
          linkLabel="All programs"
          description="Start with the subjects and possibilities that interest you."
        />
        {data.unavailable ? (
          <RetryPanel />
        ) : data.programs.length ? (
          <div className="grid-3">
            {data.programs.slice(0, 3).map((item) => (
              <ProgramCard item={item} key={item.slug} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Current program details are being reviewed."
            action={
              <Link className="text-link" href="/contact">
                Ask about a program
                <ArrowUpRight size={18} aria-hidden />
              </Link>
            }
          >
            Speak with the college to confirm the latest offerings and entry requirements.
          </EmptyState>
        )}
      </SectionContainer>
      <SectionContainer className="gallery-story home-gallery">
        <SectionHeading
          eyebrow="Campus stories"
          title="Get a closer look."
          href="/gallery"
          linkLabel="Explore the gallery"
        />
        {data.unavailable ? (
          <RetryPanel title="Campus photographs are temporarily unavailable" />
        ) : data.albums.length ? (
          <div className="grid-3">
            {data.albums.slice(0, 3).map((item) => (
              <GalleryCard item={item} key={item.slug} />
            ))}
          </div>
        ) : (
          <div className="grid-2">
            <div className="gallery-placeholder" aria-hidden="true">
              <span>Campus stories, coming into focus</span>
            </div>
            <div>
              <h3>Discover Scott beyond the prospectus.</h3>
              <p>
                Campus photographs will appear here after review. In the meantime, ask the college
                about visiting and getting to know the campus.
              </p>
              <Link href="/contact" className="text-link">
                Ask about a visit
                <ArrowUpRight size={18} aria-hidden />
              </Link>
            </div>
          </div>
        )}
      </SectionContainer>
      {data.people.length ? (
        <SectionContainer className="home-people">
          <SectionHeading
            eyebrow="People at Scott"
            title="Meet the people behind the college."
            href="/faculty"
            linkLabel="Meet our people"
          />
          <div className="grid-3">
            {data.people.map((item) => (
              <PersonCard key={item.slug} item={item} />
            ))}
          </div>
        </SectionContainer>
      ) : null}
      <SectionContainer className="home-news">
        <SectionHeading
          eyebrow="News & notices"
          title="Keep up with Scott."
          href="/news"
          linkLabel="All updates"
        />
        {data.unavailable ? (
          <RetryPanel title="Updates are temporarily unavailable" />
        ) : data.news.length ? (
          <div className="grid-3">
            {data.news.slice(0, 3).map((item) => (
              <NewsCard item={item} key={item.slug} />
            ))}
          </div>
        ) : (
          <EmptyState title="No news published yet.">
            Check back for college announcements and new stories.
          </EmptyState>
        )}
      </SectionContainer>
      <SectionContainer className="home-admissions">
        <div className="admissions-callout">
          <div>
            <p className="eyebrow">Your next step</p>
            <h2>Thinking about joining Scott?</h2>
            <p>
              Ask about current admissions, program requirements and timelines before making your
              plans.
            </p>
          </div>
          <div className="admissions-callout-actions">
            <Button asChild>
              <Link href="/admissions">
                Admissions guidance
                <ArrowUpRight size={18} aria-hidden />
              </Link>
            </Button>
            <Link href="/contact?category=admissions" className="text-link">
              Ask your questions <ArrowUpRight size={17} aria-hidden />
            </Link>
          </div>
        </div>
      </SectionContainer>
      <SectionContainer className="home-faq">
        <div className="faq-layout">
          <div>
            <p className="eyebrow">A little clarity</p>
            <h2>
              Questions are
              <br />a good beginning.
            </h2>
            <Link href="/faq" className="text-link">
              More guidance
              <ArrowUpRight size={18} aria-hidden />
            </Link>
          </div>
          <FaqPreview />
        </div>
      </SectionContainer>
      <div className="shell">
        <div className="contact-callout">
          <div>
            <p className="eyebrow">Let’s talk</p>
            <h2>What would you like to know?</h2>
            <p>
              Program questions, admissions guidance, or planning a visit. Start a conversation.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/contact">
              Contact Scott
              <ArrowUpRight size={18} aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
    </>
  );
}
