'use client';

import Link from 'next/link';
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { ImageWrapper } from '@/components/ui/image-wrapper';
import { Button } from '@/components/ui/button';
import { useClientReady } from '@/components/ui/use-client-ready';
import type { ApprovedImage } from '@/repositories/media';

export type CampusSlide = {
  image: ApprovedImage;
  label: string;
  heading: string;
  description?: string;
  fit?: 'cover' | 'contain';
  href: string;
  action: string;
};

const reducedMotionQuery = '(prefers-reduced-motion: reduce)';
const subscribeMotion = (notify: () => void) => {
  const query = window.matchMedia(reducedMotionQuery);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};
const subscribeVisibility = (notify: () => void) => {
  document.addEventListener('visibilitychange', notify);
  return () => document.removeEventListener('visibilitychange', notify);
};
const motionSnapshot = () => window.matchMedia(reducedMotionQuery).matches;
const visibilitySnapshot = () => document.visibilityState === 'visible';

/** Other consumers remain manual; Home explicitly opts into accessible rotation. */
export function CampusCarousel({
  slides,
  autoplay = false,
  imageSizes = '(max-width: 767px) calc(100vw - 40px), (max-width: 1343px) calc(50vw - 48px), 600px',
}: {
  slides: CampusSlide[];
  autoplay?: boolean;
  imageSizes?: string;
}) {
  const ready = useClientReady();
  const [active, setActive] = useState(0);
  const [visited, setVisited] = useState([0, 1]);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [restart, setRestart] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const reducedMotion = useSyncExternalStore(subscribeMotion, motionSnapshot, () => true);
  const visible = useSyncExternalStore(subscribeVisibility, visibilitySnapshot, () => false);
  const guidanceId = useId();
  const carousel = useRef<HTMLElement>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const move = useCallback(
    (index: number, manual = true) => {
      const next = (index + slides.length) % slides.length;
      setActive(next);
      setVisited((previous) => [...new Set([...previous, next, (next + 1) % slides.length])]);
      if (manual) {
        setRestart((previous) => previous + 1);
        setAnnouncement(`${next + 1} of ${slides.length}: ${slides[next].label}`);
      }
    },
    [slides],
  );
  useEffect(() => {
    if (
      !autoplay ||
      !ready ||
      slides.length < 2 ||
      paused ||
      hovered ||
      focused ||
      reducedMotion ||
      !visible
    )
      return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      // Keep the outgoing photograph until the already preloaded next image is ready.
      const next = (active + 1) % slides.length;
      const image = carousel.current?.querySelectorAll('.campus-slide')[next]?.querySelector('img');
      if (image && !image.complete) {
        try {
          await image.decode();
        } catch {
          // Existing ImageWrapper owns its accessible error and retry presentation.
        }
      }
      if (!cancelled) move(next, false);
    }, 3000);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    active,
    autoplay,
    focused,
    hovered,
    move,
    paused,
    ready,
    reducedMotion,
    restart,
    slides.length,
    visible,
  ]);
  if (!slides.length) return null;
  return (
    <section
      ref={carousel}
      className="campus-hero campus-carousel"
      data-autoplay={autoplay || undefined}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'touch') setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      aria-label="Explore Scott"
      aria-roledescription="carousel"
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          move(active + (event.key === 'ArrowLeft' ? -1 : 1));
        }
      }}
    >
      <div
        className="campus-slides"
        onPointerDown={(event) => {
          if (event.pointerType === 'touch')
            pointer.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerUp={(event) => {
          if (!pointer.current) return;
          const dx = event.clientX - pointer.current.x;
          const dy = event.clientY - pointer.current.y;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5)
            move(active + (dx < 0 ? 1 : -1));
          pointer.current = null;
        }}
        onPointerCancel={() => {
          pointer.current = null;
        }}
      >
        {slides.map((slide, index) => (
          <figure
            key={slide.href}
            className="campus-slide"
            data-active={index === active || undefined}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${slides.length}: ${slide.label}`}
            aria-hidden={index !== active}
            inert={index !== active}
          >
            <div className="campus-slide-media" data-fit={slide.fit ?? 'cover'}>
              {visited.includes(index) && (
                <ImageWrapper
                  {...slide.image}
                  priority={index === 0}
                  eager={index !== 0}
                  sizes={imageSizes}
                />
              )}
            </div>
            <figcaption>
              <span className="eyebrow">{slide.label}</span>
              <h2>{slide.heading}</h2>
              {slide.description && <p>{slide.description}</p>}
              <Link href={slide.href} className="carousel-action">
                {slide.action} <ArrowUpRight size={17} aria-hidden />
              </Link>
            </figcaption>
          </figure>
        ))}
      </div>
      {ready && slides.length > 1 && (
        <div className="carousel-controls">
          {autoplay && (
            <Button
              className="carousel-toggle"
              appearance="institutional"
              size="icon"
              variant="text"
              aria-label={paused || reducedMotion ? 'Play slideshow' : 'Pause slideshow'}
              aria-describedby={guidanceId}
              disabled={reducedMotion}
              onClick={() => setPaused((previous) => !previous)}
            >
              {paused || reducedMotion ? (
                <Play size={18} aria-hidden />
              ) : (
                <Pause size={18} aria-hidden />
              )}
            </Button>
          )}
          <Button
            appearance="institutional"
            size="icon"
            variant="text"
            aria-label="Previous slide"
            onClick={() => move(active - 1)}
          >
            <ChevronLeft size={18} aria-hidden />
          </Button>
          <div className="carousel-dots" aria-label="Choose a slide">
            {slides.map((slide, index) => (
              <button
                key={slide.href}
                type="button"
                aria-label={`Show slide ${index + 1}: ${slide.label}`}
                aria-current={active === index ? 'true' : undefined}
                onClick={() => move(index)}
              >
                <span />
              </button>
            ))}
          </div>
          <Button
            appearance="institutional"
            size="icon"
            variant="text"
            aria-label="Next slide"
            onClick={() => move(active + 1)}
          >
            <ChevronRight size={18} aria-hidden />
          </Button>
        </div>
      )}
      {autoplay && (
        <span className="sr-only" id={guidanceId}>
          {reducedMotion
            ? 'Automatic rotation is disabled by your reduced motion preference. Use the slide controls to explore.'
            : 'Slides rotate every three seconds. Rotation pauses while hovered or focused.'}
        </span>
      )}
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {autoplay ? announcement : `${active + 1} of ${slides.length}: ${slides[active].label}`}
      </span>
    </section>
  );
}
