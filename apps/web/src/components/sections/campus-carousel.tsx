'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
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

const interval = 3000;
const motionQuery = '(prefers-reduced-motion: reduce)';
const reducedMotion = () => window.matchMedia?.(motionQuery).matches ?? false;
const visiblePage = () => document.visibilityState === 'visible';
const never = () => false;

function subscribeToMotion(callback: () => void) {
  const media = window.matchMedia?.(motionQuery);
  media?.addEventListener('change', callback);
  return () => media?.removeEventListener('change', callback);
}

function subscribeToVisibility(callback: () => void) {
  document.addEventListener('visibilitychange', callback);
  return () => document.removeEventListener('visibilitychange', callback);
}

export function CampusCarousel({
  slides,
  imageSizes = '(max-width: 767px) calc(100vw - 40px), (max-width: 1343px) calc(50vw - 48px), 600px',
}: {
  slides: CampusSlide[];
  imageSizes?: string;
}) {
  const ready = useClientReady();
  const [active, setActive] = useState(0);
  const [visited, setVisited] = useState([0, 1]);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const prefersReducedMotion = useSyncExternalStore(subscribeToMotion, reducedMotion, never);
  const pageVisible = useSyncExternalStore(subscribeToVisibility, visiblePage, never);
  const canRotate = ready && slides.length > 1 && !prefersReducedMotion;
  const rotationEnabled = canRotate && !paused;
  const rotating = rotationEnabled && !hovered && pageVisible;
  const slideCount = slides.length;

  useEffect(() => {
    if (!rotating) return;
    const next = (active + 1) % slideCount;
    const timer = window.setTimeout(() => {
      setActive(next);
      setVisited((previous) => [...new Set([...previous, next, (next + 1) % slideCount])]);
    }, interval);
    return () => window.clearTimeout(timer);
  }, [active, rotating, slideCount]);

  function move(index: number) {
    const next = (index + slideCount) % slideCount;
    setPaused(true);
    setActive(next);
    setVisited((previous) => [...new Set([...previous, next, (next + 1) % slideCount])]);
  }

  if (!slides.length) return null;

  return (
    <section
      className="campus-hero campus-carousel"
      tabIndex={0}
      aria-label="Explore Scott"
      aria-roledescription="carousel"
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onFocusCapture={(event) => {
        if (event.target.matches(':focus-visible')) setPaused(true);
      }}
      onKeyDown={(event) => {
        if (slides.length > 1 && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
          event.preventDefault();
          // A slide link becomes inert on navigation. Keep keyboard focus in the carousel.
          if (event.target instanceof HTMLElement && event.target.closest('.campus-slide')) {
            event.currentTarget.focus({ preventScroll: true });
          }
          move(active + (event.key === 'ArrowLeft' ? -1 : 1));
        }
      }}
    >
      {canRotate && (
        <Button
          appearance="institutional"
          size="icon"
          variant="text"
          className="carousel-rotation"
          aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
        </Button>
      )}
      <div
        className="campus-slides"
        onPointerDown={(event) => {
          if (event.pointerType === 'touch') {
            pointer.current = { x: event.clientX, y: event.clientY };
          }
        }}
        onPointerUp={(event) => {
          if (!pointer.current) return;
          const dx = event.clientX - pointer.current.x;
          const dy = event.clientY - pointer.current.y;
          if (slideCount > 1 && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) {
            move(active + (dx < 0 ? 1 : -1));
          }
          pointer.current = null;
        }}
        onPointerCancel={() => {
          pointer.current = null;
        }}
      >
        {slides.map((slide, index) => (
          <figure
            key={`${slide.href}-${index}`}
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
                key={`${slide.href}-${index}`}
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
      <span
        className="sr-only"
        role="status"
        aria-live={rotationEnabled ? 'off' : 'polite'}
        aria-atomic="true"
      >
        {`${active + 1} of ${slideCount}: ${slides[active].label}`}
      </span>
    </section>
  );
}
