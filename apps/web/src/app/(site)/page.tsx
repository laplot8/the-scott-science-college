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
  const usedSlides = new Set<string>();
  const addSlide = (slide: CampusSlide) => {
    if (usedSlides.has(slide.image.src)) return;
    usedSlides.add(slide.image.src);
    slides.push(slide);
  };

  // Lead with an authentic full-frame campus photograph (never cropped promotional flyers or the lab image).
  const customHero =
    data.hero && data.hero.src !== media.promotion?.src && data.hero.src !== media.laboratory?.src
      ? data.hero
      : undefined;
  const leadHeroImage =
    customHero ??
    media.community ??
    media.courtyard ??
    media.campusEvent ??
    data.albums.find(
      (album) =>
        album.image &&
        album.image.src !== media.laboratory?.src &&
        album.image.src !== media.promotion?.src,
    )?.image;

  if (leadHeroImage) {
    addSlide({
      image: leadHeroImage,
      label: 'Life at Scott',
      heading:
        (leadHeroImage.src === data.hero?.src ? data.home?.heroCaption : undefined) ??
        'A closer look at college life.',
      href: '/gallery',
      action: 'Explore the gallery',
    });
  }
  if (media.laboratory) {
    addSlide({
      image: media.laboratory,
      fit: 'contain',
      label: 'Academics',
      heading: 'Find your academic direction.',
      href: '/academics',
      action: 'Explore programs',
    });
  }
  const thirdHeroImage = [
    media.courtyard,
    media.campusEvent,
    media.community,
    ...data.albums.map((album) => album.image),
  ].find((image) => image && !usedSlides.has(image.src) && image.src !== media.promotion?.src);
  if (thirdHeroImage) {
    addSlide({
      image: thirdHeroImage,
      label: 'Campus life',
      heading: 'Begin with a conversation.',
      href: '/admissions',
      action: 'Admissions guidance',
    });
  }
  const newsWithImage = data.news.find(
    (item) =>
      item.image && !usedSlides.has(item.image.src) && item.image.src !== media.promotion?.src,
  );
  if (newsWithImage?.image) {
    addSlide({
      image: newsWithImage.image,
      label: 'From the college',
      heading: newsWithImage.title,
      href: `/news/${newsWithImage.slug}`,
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
      <section className="hero home-hero home-hero--premium home-hero--v3">
        <div className="shell">
          <div className="hero-grid">
            <div className="hero-copy">
              <div className="home-hero-heading">
                <p className="eyebrow hero-eyebrow">
                  <span aria-hidden />
                  The Scott Science College
                </p>
                <h1>
                  Your next chapter. <span>Start with Scott.</span>
                </h1>
              </div>
              <div className="home-hero-introduction">
                <p>Explore your academic interests at The Scott Science College in Wahndo.</p>
                <div
                  className="button-row home-photo-actions"
                  role="group"
                  aria-label="Explore your next step"
                >
                  <Button asChild appearance="institutional">
                    <Link href="/academics">
                      Explore Programs <ArrowUpRight size={18} aria-hidden />
                    </Link>
                  </Button>
                  <Button asChild appearance="institutional" variant="outline">
                    <Link href="/admissions">
                      Admissions <ArrowUpRight size={18} aria-hidden />
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
            <div className="home-hero-stage">
              {slides.length ? (
                <CampusCarousel
                  slides={slides}
                  imageSizes="(max-width: 767px) calc(100vw - 40px), (max-width: 903px) calc(100vw - 64px), (max-width: 1023px) 840px, (max-width: 1454px) calc(56.544vw - 25px), (max-width: 1487px) calc(62vw - 104px), 818px"
                />
              ) : (
                <AcademicGraphic />
              )}
            </div>
          </div>
        </div>
      </section>
      <SectionContainer id="discover-scott" className="home-story home-learning surface">
        <div className="home-story-introduction" data-reveal>
          <div>
            <p className="eyebrow">About Scott</p>
            <h2>Learning with purpose.</h2>
          </div>
          <div>
            <p>
              {data.home?.introduction ??
                'Choosing a college starts with understanding your options. Discover academic information, follow college updates, and speak with Scott about the questions that shape your decision.'}
            </p>
            <Button asChild appearance="institutional" variant="outline">
              <Link href="/about">
                Get to know the college <ArrowUpRight size={18} aria-hidden />
              </Link>
            </Button>
          </div>
        </div>
        {data.home?.features.length ? (
          <div className="learning-layout">
            {media.laboratory && (
              <figure className="learning-photograph">
                <ImageWrapper
                  {...media.laboratory}
                  sizes="(max-width: 767px) calc(100vw - 40px), (max-width: 1023px) calc(48vw - 46px), (max-width: 1454px) calc(43.776vw - 20px), (max-width: 1503px) calc(48vw - 81px), 634px"
                />
                <figcaption>
                  Practical learning at Scott.
                  <Link href="/gallery/scott-learning">
                    Explore the album <ArrowUpRight size={16} aria-hidden />
                  </Link>
                </figcaption>
              </figure>
            )}
            <div className="learning-copy">
              <p className="eyebrow">Why Scott</p>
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
        ) : null}
      </SectionContainer>
      <SectionContainer className="home-programs">
        <SectionHeading
          eyebrow="Academics"
          title="Find your direction."
          href="/academics"
          linkLabel="All programs"
          actionAppearance="institutional"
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
          actionAppearance="institutional"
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
      {data.unavailable || data.news.length ? (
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
      ) : null}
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
            <Button asChild appearance="institutional">
              <Link href="/admissions">
                Admissions guidance
                <ArrowUpRight size={18} aria-hidden />
              </Link>
            </Button>
          </div>
        </div>
      </SectionContainer>
      <section className="section home-inquiry" aria-labelledby="home-inquiry-title">
        <div className="shell inquiry-composition">
          <div className="inquiry-intro">
            <p className="eyebrow">A little clarity</p>
            <h2 id="home-inquiry-title">Questions are a good beginning.</h2>
            <p>
              Program questions, admissions guidance, or planning a visit. Start a conversation.
            </p>
            <Button asChild appearance="institutional">
              <Link href="/contact">
                Contact Scott <ArrowUpRight size={18} aria-hidden />
              </Link>
            </Button>
          </div>
          <div className="inquiry-guidance">
            <p className="eyebrow">Helpful next steps</p>
            <h3>Find a starting point.</h3>
            <FaqPreview />
            <Button asChild appearance="institutional" variant="outline">
              <Link href="/faq">
                More guidance <ArrowUpRight size={18} aria-hidden />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
