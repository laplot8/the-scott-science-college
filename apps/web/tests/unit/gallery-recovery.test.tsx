// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { GalleryGrid } from '@/components/sections/gallery-grid';
import { ImageWrapper } from '@/components/ui/interactive';
import type { GalleryPhoto } from '@/repositories/gallery';

afterEach(cleanup);
const photo: GalleryPhoto = {
  id: 'test-photo',
  title: 'Campus garden',
  caption: 'Garden photograph',
  albumTitle: 'Campus',
  albumSlug: 'campus',
  category: 'campus',
  image: { src: '/test-photo.jpg', alt: 'Campus garden photograph', width: 800, height: 600 },
};
it('offers a real image retry without nesting interactive controls in the photo opener', () => {
  const { container } = render(<GalleryGrid photos={[photo]} />);
  fireEvent.error(screen.getByAltText(photo.image.alt));
  expect(container.querySelector('button button')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Retry image' }));
  expect(screen.getByAltText(photo.image.alt).getAttribute('src')).toContain('retry=1');
});
it('keeps thumbnail navigation a single control when its image fails', () => {
  const { container } = render(
    <button aria-label="View photograph 1">
      <ImageWrapper {...photo.image} retryable={false} />
    </button>,
  );
  fireEvent.error(screen.getByAltText(photo.image.alt));
  expect(container.querySelector('button button')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Retry image' })).toBeNull();
  expect(screen.getByRole('button', { name: 'View photograph 1' })).toBeTruthy();
});

it('recovers a failed lightbox resource without carrying failure into another photograph', () => {
  const show = HTMLDialogElement.prototype.showModal;
  const close = HTMLDialogElement.prototype.close;
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
  try {
    const second: GalleryPhoto = {
      ...photo,
      id: 'second-photo',
      image: { ...photo.image, src: '/second-photo.jpg', alt: 'Second isolated test photograph' },
    };
    const { container } = render(<GalleryGrid photos={[photo, second]} />);
    fireEvent.click(screen.getAllByRole('button', { name: /^Open photograph/ })[0]);
    const stage = container.querySelector('.lightbox-stage')!;
    fireEvent.error(stage.querySelector('img')!);
    expect(stage.querySelector('.image-fallback')).toBeTruthy();
    fireEvent.click(stage.querySelector('button')!);
    expect(stage.querySelector('img')?.getAttribute('src')).toContain('retry=1');
    fireEvent.click(screen.getByRole('button', { name: 'Next photograph' }));
    expect(stage.querySelector('.image-fallback')).toBeNull();
    expect(stage.querySelector('img')?.getAttribute('alt')).toBe(second.image.alt);
    fireEvent.click(screen.getByRole('button', { name: 'Previous photograph' }));
    expect(stage.querySelector('img')?.getAttribute('src')).not.toContain('retry=1');
    expect(container.querySelector('button button')).toBeNull();
  } finally {
    HTMLDialogElement.prototype.showModal = show;
    HTMLDialogElement.prototype.close = close;
  }
});
