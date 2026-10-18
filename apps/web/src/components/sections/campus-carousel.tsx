'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { ImageWrapper } from '@/components/ui/image-wrapper';
import { Button } from '@/components/ui/button';
import { useClientReady } from '@/components/ui/use-client-ready';
import type { ApprovedImage } from '@/repositories/media';

export type CampusSlide = {
  image: ApprovedImage;
  label: string;
  heading: string;
  description?: string;
  href: string;
  action: string;
};

/** Manual by default: no timer, distraction, or motion/reading-time dependency. */
export function CampusCarousel({ slides }: { slides: CampusSlide[] }) {
  const ready = useClientReady();
  const [active, setActive] = useState(0);
  const [visited, setVisited] = useState([0, 1]);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  function move(index: number) {
    const next = (index + slides.length) % slides.length;
    setActive(next);
    setVisited((previous) => [...new Set([...previous, next, (next + 1) % slides.length])]);
  }
  if (!slides.length) return null;
  return (
    <section
      className="campus-hero campus-carousel"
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
            <div className="campus-slide-media">
              {visited.includes(index) && (
                <ImageWrapper
                  {...slide.image}
                  priority={index === 0}
                  eager={index !== 0}
                  sizes="(max-width: 767px) calc(100vw - 40px), (max-width: 1343px) calc(50vw - 48px), 600px"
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
          <Button variant="text" aria-label="Previous slide" onClick={() => move(active - 1)}>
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
          <Button variant="text" aria-label="Next slide" onClick={() => move(active + 1)}>
            <ChevronRight size={18} aria-hidden />
          </Button>
        </div>
      )}
      <span className="sr-only" role="status" aria-live="polite">
        {active + 1} of {slides.length}: {slides[active].label}
      </span>
    </section>
  );
}
