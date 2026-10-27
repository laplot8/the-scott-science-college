// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GalleryGrid } from '@/components/sections/gallery-grid';
import type { GalleryPhoto } from '@/repositories/gallery';

const photos: GalleryPhoto[] = Array.from({ length: 12 }, (_, index) => ({
  id: `isolated-gallery-${index}`,
  title: 'Repeated unit fixture title',
  caption: `Isolated unit fixture caption ${index + 1}; not published college content.`,
  albumTitle: 'Isolated test album',
  albumSlug: 'isolated-test-album',
  category: 'other',
  image: {
    src: `/test-gallery-${index}.jpg`,
    alt: `Original unit fixture alt ${index + 1}`,
    width: 800,
    height: 600,
  },
}));
const dialogMethods = Object.fromEntries(
  ['showModal', 'close'].map((key) => [
    key,
    Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, key),
  ]),
);
beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    writable: true,
    value: function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    writable: true,
    value: function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    },
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  for (const [key, descriptor] of Object.entries(dialogMethods)) {
    if (descriptor) Object.defineProperty(HTMLDialogElement.prototype, key, descriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, key);
  }
});
it('distinguishes repeated titles by page position while retaining captions and original alt text', () => {
  const { container } = render(<GalleryGrid photos={photos.slice(0, 2)} />);
  expect(
    screen.getByRole('button', {
      name: 'Open photograph 2 of 2 on this page: Repeated unit fixture title',
    }),
  ).toBeTruthy();
  expect(screen.getByText(photos[1].caption)).toBeTruthy();
  expect(screen.getByAltText(photos[1].image.alt)).toBeTruthy();
  expect(
    container.querySelector('figcaption a, figcaption button, figcaption[tabindex]'),
  ).toBeNull();
});
it('opens a single-photo dialog with genuinely disabled navigation and returns focus on close', () => {
  render(<GalleryGrid photos={photos.slice(0, 1)} />);
  const opener = screen.getByRole('button', { name: /^Open photograph/ });
  fireEvent.click(opener);
  expect(screen.getByRole('button', { name: 'Close lightbox' })).toBe(document.activeElement);
  expect(
    (screen.getByRole('button', { name: 'Previous photograph' }) as HTMLButtonElement).disabled,
  ).toBe(true);
  expect(
    (screen.getByRole('button', { name: 'Next photograph' }) as HTMLButtonElement).disabled,
  ).toBe(true);
  expect(screen.queryByRole('navigation', { name: 'Choose a photograph' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Close lightbox' }));
  expect(document.activeElement).toBe(opener);
  expect(screen.queryByRole('dialog')).toBeNull();
});
it('keeps an empty collection closed with no photograph opener', () => {
  render(<GalleryGrid photos={[]} />);
  expect(screen.queryByRole('button', { name: /^Open photograph/ })).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();
});
it('reveals last, middle and first thumbnails by scrolling only their strip, preserving focus', () => {
  const pageScroll = vi.spyOn(window, 'scrollTo');
  render(<GalleryGrid photos={photos} />);
  const nav = document.querySelector<HTMLElement>('.lightbox-thumbnails')!;
  Object.defineProperties(nav, {
    clientWidth: { configurable: true, value: 300 },
    clientLeft: { configurable: true, value: 0 },
  });
  vi.spyOn(nav, 'getBoundingClientRect').mockImplementation(() => new DOMRect(100, 200, 300, 52));
  for (const [index, button] of Array.from(nav.querySelectorAll('button')).entries()) {
    vi.spyOn(button, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(104 + index * 64 - nav.scrollLeft, 204, 56, 46),
    );
  }
  fireEvent.click(screen.getAllByRole('button', { name: /^Open photograph/ })[0]);
  const previous = screen.getByRole('button', { name: 'Previous photograph' });
  previous.focus();
  fireEvent.click(previous);
  let current = nav.querySelector<HTMLElement>('[aria-current="true"]')!;
  expect(current.getBoundingClientRect().right).toBeLessThanOrEqual(396);
  expect(nav.scrollLeft).toBeGreaterThan(0);
  expect(document.activeElement).toBe(previous);
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowRight' });
  current = nav.querySelector<HTMLElement>('[aria-current="true"]')!;
  expect(current.getBoundingClientRect().left).toBeGreaterThanOrEqual(104);
  expect(nav.scrollLeft).toBe(0);
  const middle = within(nav).getByRole('button', { name: /^View photograph 7:/ });
  fireEvent.click(middle);
  expect(middle.getBoundingClientRect().right).toBeLessThanOrEqual(396);
  expect(document.activeElement).toBe(previous);
  expect(pageScroll).not.toHaveBeenCalled();
});
it('retains page-scoped wrapping and announces the selected caption without changing stored text', () => {
  render(<GalleryGrid photos={photos.slice(0, 2)} />);
  fireEvent.click(screen.getAllByRole('button', { name: /^Open photograph/ })[0]);
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowLeft' });
  expect(screen.getByRole('dialog').querySelector('.lightbox-controls')?.textContent).toContain(
    '2 of 2 on this page',
  );
  expect(screen.getByRole('dialog').querySelector('[aria-live="polite"]')?.textContent).toContain(
    photos[1].caption,
  );
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'ArrowRight' });
  expect(screen.getByRole('dialog').querySelector('.lightbox-controls')?.textContent).toContain(
    '1 of 2 on this page',
  );
});
