// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CampusCarousel, type CampusSlide } from '../../src/components/sections/campus-carousel';

vi.mock('@/components/ui/image-wrapper', () => ({
  ImageWrapper: ({
    alt,
    priority,
    eager,
  }: {
    alt: string;
    priority?: boolean;
    eager?: boolean;
  }) => (
    <div
      role="img"
      aria-label={alt}
      data-priority={priority || undefined}
      data-eager={eager || undefined}
    />
  ),
}));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const activeLabel = (container: HTMLElement) =>
  container.querySelector('.campus-slide[data-active]')?.getAttribute('aria-label');

const slides: CampusSlide[] = [
  {
    image: { src: '/api/media/first', alt: 'First community', width: 1280, height: 720 },
    label: 'Life',
    heading: 'Life heading',
    href: '/gallery',
    action: 'Gallery',
  },
  {
    image: { src: '/api/media/lab', alt: 'Laboratory composite', width: 1332, height: 624 },
    fit: 'contain',
    label: 'Learning',
    heading: 'Learning heading',
    href: '/academics',
    action: 'Programs',
  },
  {
    image: { src: '/api/media/community', alt: 'Second community', width: 1280, height: 720 },
    label: 'Community',
    heading: 'Community heading',
    href: '/admissions',
    action: 'Guidance',
  },
];

it('defaults community photos to cover and applies the explicit laboratory contain choice', () => {
  const { container } = render(<CampusCarousel slides={slides} />);
  expect(
    [...container.querySelectorAll('.campus-slide-media')].map((node) =>
      node.getAttribute('data-fit'),
    ),
  ).toEqual(['cover', 'contain', 'cover']);
  expect(container.querySelectorAll('[data-priority="true"]')).toHaveLength(1);
  expect(container.querySelectorAll('[role="img"]')).toHaveLength(2); // Current and next only.
  expect(container.querySelectorAll('.campus-slide[inert]')).toHaveLength(2);
});

it('retains manual keyboard, bounded loading, order and active-slide accessibility', () => {
  const { container } = render(<CampusCarousel slides={slides} />);
  fireEvent.keyDown(screen.getByRole('region', { name: 'Explore Scott' }), { key: 'ArrowRight' });
  const active = container.querySelector('.campus-slide[data-active]')!;
  expect(active.getAttribute('aria-label')).toBe('2 of 3: Learning');
  expect(active.hasAttribute('inert')).toBe(false);
  expect(active.querySelector('a')?.getAttribute('href')).toBe('/academics');
  expect(container.querySelectorAll('[role="img"]')).toHaveLength(3);
  expect(screen.getByRole('status').textContent).toBe('2 of 3: Learning');
  fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
  expect(container.querySelector('.campus-slide[data-active] a')?.getAttribute('href')).toBe(
    '/admissions',
  );
});

it('renders no control or image for an empty slide set', () => {
  const { container } = render(<CampusCarousel slides={[]} />);
  expect(container.childElementCount).toBe(0);
});

it('renders a single slide without navigation controls', () => {
  const { container } = render(<CampusCarousel slides={slides.slice(0, 1)} />);
  expect(container.querySelectorAll('.campus-slide')).toHaveLength(1);
  expect(container.querySelector('.carousel-controls')).toBeNull();
});

it('advances every three seconds and keeps automatic changes silent', () => {
  const { container } = render(<CampusCarousel slides={slides} />);
  const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  advance(2999);
  expect(activeLabel(container)).toBe('1 of 3: Life');
  advance(1);
  expect(activeLabel(container)).toBe('2 of 3: Learning');
  expect(screen.getByRole('status').getAttribute('aria-live')).toBe('off');
  advance(3000);
  expect(activeLabel(container)).toBe('3 of 3: Community');
  advance(3000);
  expect(activeLabel(container)).toBe('1 of 3: Life');
});

it('holds a manual selection until the visitor restarts rotation', () => {
  const { container } = render(<CampusCarousel slides={slides} />);
  fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
  act(() => vi.advanceTimersByTime(15_000));
  expect(activeLabel(container)).toBe('2 of 3: Learning');
  expect(screen.getByRole('status').getAttribute('aria-live')).toBe('polite');
  fireEvent.click(screen.getByRole('button', { name: 'Play slideshow' }));
  act(() => vi.advanceTimersByTime(3000));
  expect(activeLabel(container)).toBe('3 of 3: Community');
});

it('supports direct slide selection via dot buttons and announces changes', () => {
  const { container } = render(<CampusCarousel slides={slides} />);
  fireEvent.click(screen.getByRole('button', { name: 'Show slide 3: Community' }));
  expect(activeLabel(container)).toBe('3 of 3: Community');
  expect(screen.getByRole('status').textContent).toBe('3 of 3: Community');
  fireEvent.click(screen.getByRole('button', { name: 'Previous slide' }));
  expect(activeLabel(container)).toBe('2 of 3: Learning');
  expect(screen.getByRole('status').textContent).toBe('2 of 3: Learning');
});

it('wraps around smoothly with previous and next controls', () => {
  const { container } = render(<CampusCarousel slides={slides} />);
  fireEvent.click(screen.getByRole('button', { name: 'Previous slide' }));
  expect(activeLabel(container)).toBe('3 of 3: Community');
  fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
  expect(activeLabel(container)).toBe('1 of 3: Life');
});

it('supports touch swipe gestures', () => {
  const { container } = render(<CampusCarousel slides={slides} />);
  const slidesContainer = container.querySelector('.campus-slides')!;
  // Swipe left: dx = -60 -> next
  fireEvent.pointerDown(slidesContainer, { pointerType: 'touch', clientX: 200, clientY: 100 });
  fireEvent.pointerUp(slidesContainer, { pointerType: 'touch', clientX: 140, clientY: 100 });
  expect(activeLabel(container)).toBe('2 of 3: Learning');

  // Swipe right: dx = +60 -> previous
  fireEvent.pointerDown(slidesContainer, { pointerType: 'touch', clientX: 100, clientY: 100 });
  fireEvent.pointerUp(slidesContainer, { pointerType: 'touch', clientX: 160, clientY: 100 });
  expect(activeLabel(container)).toBe('1 of 3: Life');
});
