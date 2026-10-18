// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { ImageWrapper } from '@/components/ui/image-wrapper';
afterEach(cleanup);
it('resets a failed image when a reused viewer receives a different resource', () => {
  const view = render(
    <ImageWrapper src="/first.png" alt="First photograph" width={200} height={100} />,
  );
  fireEvent.error(screen.getByRole('img'));
  expect(screen.getByRole('button', { name: 'Retry image' })).toBeTruthy();
  view.rerender(
    <ImageWrapper src="/second.png" alt="Second photograph" width={200} height={100} />,
  );
  const resource = new URL(screen.getByRole('img').getAttribute('src')!, 'http://localhost');
  expect(resource.searchParams.get('url')).toBe('/second.png');
  expect(screen.queryByRole('button', { name: 'Retry image' })).toBeNull();
});
it('retries without corrupting an existing resource query', () => {
  render(
    <ImageWrapper
      src="/photo.png?variant=approved"
      alt="Approved photograph"
      width={200}
      height={100}
    />,
  );
  fireEvent.error(screen.getByRole('img'));
  fireEvent.click(screen.getByRole('button', { name: 'Retry image' }));
  const retried = new URL(screen.getByRole('img').getAttribute('src')!, 'http://localhost');
  expect(retried.pathname).toBe('/photo.png');
  expect([...retried.searchParams]).toEqual([
    ['variant', 'approved'],
    ['retry', '1'],
  ]);
});
