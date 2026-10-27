'use client';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X, Expand } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ImageWrapper } from '@/components/ui/image-wrapper';
import { CardMedia } from '@/components/ui/card-media';
import { trapDialogFocus } from '@/components/ui/dialog-focus';
import { newsDate } from '@/lib/content/news';
import type { GalleryPhoto } from '@/repositories/gallery';
export function GalleryGrid({ photos }: { photos: GalleryPhoto[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const thumbnails = useRef<HTMLElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const opened = active !== null;
  const photo = active !== null ? photos[active] : undefined;
  useEffect(() => {
    if (opened && dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      closeButton.current?.focus();
    }
  }, [opened]);
  useEffect(() => {
    const strip = thumbnails.current;
    if (active === null || !strip) return;
    const selected = strip.querySelector<HTMLButtonElement>('[aria-current="true"]');
    if (!selected) return;
    const frame = strip.getBoundingClientRect();
    const item = selected.getBoundingClientRect();
    // Reveal the nearest edge inside this strip only. Moving focus or using
    // scrollIntoView here would also scroll the surrounding dialog/page.
    const left = frame.left + strip.clientLeft + 4;
    const right = frame.left + strip.clientLeft + strip.clientWidth - 4;
    if (item.left < left) strip.scrollLeft += item.left - left;
    else if (item.right > right) strip.scrollLeft += item.right - right;
  }, [active]);
  function close() {
    dialog.current?.close();
  }
  function move(direction: number) {
    setActive((value) =>
      value === null ? null : (value + direction + photos.length) % photos.length,
    );
  }
  return (
    <>
      <ul className="gallery-grid gallery-grid--premium">
        {photos.map((item, index) => (
          <li key={item.id}>
            <figure>
              <div className="gallery-photo">
                <CardMedia
                  image={item.image}
                  kind="gallery"
                  title={item.title}
                  sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw"
                  priority={index < 2}
                />
                <button
                  type="button"
                  className="gallery-open-visual"
                  aria-label={`Open photograph ${index + 1} of ${photos.length} on this page: ${item.title}`}
                  onClick={(event) => {
                    trigger.current = event.currentTarget;
                    setActive(index);
                  }}
                >
                  <span className="gallery-expand">
                    <Expand size={18} aria-hidden />
                    <span>View photograph</span>
                  </span>
                </button>
              </div>
              <figcaption>
                <span className="eyebrow">{item.albumTitle}</span>
                <h3>{item.title}</h3>
                <p>{item.caption}</p>
                {item.date && <time dateTime={item.date}>{newsDate(item.date)}</time>}
                {item.image.credit && (
                  <span className="media-credit">Credit: {item.image.credit}</span>
                )}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialog}
        className="gallery-lightbox gallery-lightbox--premium"
        aria-labelledby="lightbox-title"
        aria-describedby="lightbox-help"
        onClose={() => {
          setActive(null);
          trigger.current?.focus();
        }}
        onKeyDown={(event) => {
          trapDialogFocus(event);
          if (event.key === 'ArrowRight') {
            event.preventDefault();
            move(1);
          }
          if (event.key === 'ArrowLeft') {
            event.preventDefault();
            move(-1);
          }
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            const rect = event.currentTarget.getBoundingClientRect();
            if (
              event.clientX < rect.left ||
              event.clientX > rect.right ||
              event.clientY < rect.top ||
              event.clientY > rect.bottom
            )
              close();
          }
        }}
      >
        <div className="lightbox-toolbar">
          <p className="eyebrow">{photo?.albumTitle ?? 'Photograph'}</p>
          <Button
            ref={closeButton}
            type="button"
            variant="text"
            appearance="institutional"
            size="icon"
            aria-label="Close lightbox"
            onClick={close}
          >
            <X size={22} aria-hidden />
          </Button>
        </div>
        <div
          className="lightbox-stage"
          onPointerDown={(event) => {
            if (event.pointerType === 'touch')
              swipe.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerUp={(event) => {
            if (!swipe.current) return;
            const dx = event.clientX - swipe.current.x,
              dy = event.clientY - swipe.current.y;
            swipe.current = null;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx < 0 ? 1 : -1);
          }}
          onPointerCancel={() => {
            swipe.current = null;
          }}
        >
          {photo && <ImageWrapper key={photo.id} {...photo.image} sizes="100vw" priority />}
        </div>
        <div className="lightbox-caption" aria-live="polite">
          <h2 id="lightbox-title">{photo?.title}</h2>
          <p>{photo?.caption}</p>
          {photo?.date && <time dateTime={photo.date}>{newsDate(photo.date)}</time>}
          {photo?.image.credit && (
            <span className="media-credit">Credit: {photo.image.credit}</span>
          )}
        </div>
        <div className="lightbox-controls">
          <Button
            type="button"
            variant="outline"
            appearance="institutional"
            aria-label="Previous photograph"
            disabled={photos.length < 2}
            onClick={() => move(-1)}
          >
            <ChevronLeft size={20} aria-hidden /> Previous
          </Button>
          <span>
            {active === null ? 0 : active + 1} of {photos.length} on this page
          </span>
          <Button
            type="button"
            variant="outline"
            appearance="institutional"
            aria-label="Next photograph"
            disabled={photos.length < 2}
            onClick={() => move(1)}
          >
            Next <ChevronRight size={20} aria-hidden />
          </Button>
        </div>
        {photos.length > 1 && (
          <nav ref={thumbnails} className="lightbox-thumbnails" aria-label="Choose a photograph">
            {photos.map((item, index) => (
              <button
                key={item.id}
                type="button"
                aria-label={`View photograph ${index + 1}: ${item.title}`}
                aria-current={active === index ? 'true' : undefined}
                onClick={() => setActive(index)}
              >
                <ImageWrapper {...item.image} alt="" sizes="72px" retryable={false} />
              </button>
            ))}
          </nav>
        )}
        <p id="lightbox-help" className="field-hint">
          Use Left/Right arrow keys or swipe to browse. Escape closes the photograph.
        </p>
      </dialog>
    </>
  );
}
