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
