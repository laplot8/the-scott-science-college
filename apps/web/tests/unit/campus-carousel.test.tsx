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
let reduced = false;
let visibility: DocumentVisibilityState = 'visible';
const motionListeners = new Set<() => void>();
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  reduced = false;
  visibility = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return reduced;
    },
    addEventListener: (_: string, listener: () => void) => motionListeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => motionListeners.delete(listener),
  }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  motionListeners.clear();
});
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const pendingTimers = () => {
  // Radix's focus-visible bookkeeping uses 1ms tasks, independently of rotation.
  advance(1);
  return vi.getTimerCount();
};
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
it('renders no control or image for an empty approved slide set', () => {
  const { container } = render(<CampusCarousel slides={[]} />);
  expect(container.childElementCount).toBe(0);
});

it('keeps other consumers manual with no timer or rotation control', () => {
  const { container } = render(<CampusCarousel slides={slides} />);
  advance(15000);
  expect(activeLabel(container)).toBe('1 of 3: Life');
  expect(screen.queryByRole('button', { name: 'Pause slideshow' })).toBeNull();
  expect(pendingTimers()).toBe(0);
});
it('rotates precisely every 3000ms, loops, preloads next, and never announces automatic changes', () => {
  const { container } = render(<CampusCarousel slides={slides} autoplay />);
  advance(2999);
  expect(activeLabel(container)).toBe('1 of 3: Life');
  advance(1);
  expect(activeLabel(container)).toBe('2 of 3: Learning');
  expect(container.querySelectorAll('[role="img"]')).toHaveLength(3);
  advance(3000);
  expect(activeLabel(container)).toBe('3 of 3: Community');
  advance(3000);
  expect(activeLabel(container)).toBe('1 of 3: Life');
  expect(screen.getByRole('status').textContent).toBe('');
  expect(pendingTimers()).toBe(1);
});
it('restarts a full interval after manual selection including the current indicator', () => {
  const { container } = render(<CampusCarousel slides={slides} autoplay />);
  advance(2500);
  fireEvent.click(screen.getByRole('button', { name: 'Show slide 1: Life' }));
  advance(2999);
  expect(activeLabel(container)).toBe('1 of 3: Life');
  advance(1);
  expect(activeLabel(container)).toBe('2 of 3: Learning');
  fireEvent.click(screen.getByRole('button', { name: 'Previous slide' }));
  expect(screen.getByRole('status').textContent).toBe('1 of 3: Life');
  advance(2999);
  expect(activeLabel(container)).toBe('1 of 3: Life');
});
it('honors persistent Pause and Play independently of temporary hover and focus pauses', () => {
  const { container } = render(<CampusCarousel slides={slides} autoplay />);
  const region = screen.getByRole('region', { name: 'Explore Scott' });
  fireEvent.pointerEnter(region);
  advance(6000);
  expect(activeLabel(container)).toBe('1 of 3: Life');
  fireEvent.pointerLeave(region);
  advance(3000);
  expect(activeLabel(container)).toBe('2 of 3: Learning');
  const control = screen.getByRole('button', { name: 'Pause slideshow' });
  fireEvent.focus(control);
  advance(6000);
  expect(activeLabel(container)).toBe('2 of 3: Learning');
  fireEvent.click(control);
  fireEvent.blur(control, { relatedTarget: document.body });
  advance(6000);
  expect(activeLabel(container)).toBe('2 of 3: Learning');
  fireEvent.click(screen.getByRole('button', { name: 'Play slideshow' }));
  advance(3000);
  expect(activeLabel(container)).toBe('3 of 3: Community');
});
it('cancels hidden-tab timers and resumes with a full interval without catching up', () => {
  const { container } = render(<CampusCarousel slides={slides} autoplay />);
  advance(2500);
  act(() => {
    visibility = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(pendingTimers()).toBe(0);
  advance(30000);
  expect(activeLabel(container)).toBe('1 of 3: Life');
  act(() => {
    visibility = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
  });
  advance(2999);
  expect(activeLabel(container)).toBe('1 of 3: Life');
  advance(1);
  expect(activeLabel(container)).toBe('2 of 3: Learning');
});
it('disables autoplay for reduced motion, including live preference changes, retaining manual controls', () => {
  reduced = true;
  const { container } = render(<CampusCarousel slides={slides} autoplay />);
  expect(screen.getByRole('button', { name: 'Play slideshow' }).hasAttribute('disabled')).toBe(
    true,
  );
  expect(pendingTimers()).toBe(0);
  fireEvent.click(screen.getByRole('button', { name: 'Next slide' }));
  expect(activeLabel(container)).toBe('2 of 3: Learning');
  act(() => {
    reduced = false;
    motionListeners.forEach((listener) => listener());
  });
  advance(3000);
  expect(activeLabel(container)).toBe('3 of 3: Community');
  act(() => {
    reduced = true;
    motionListeners.forEach((listener) => listener());
  });
  expect(pendingTimers()).toBe(0);
});
it('cleans up timers and motion listeners on unmount and never rotates a single image', () => {
  const view = render(<CampusCarousel slides={slides} autoplay />);
  expect(pendingTimers()).toBe(1);
  view.unmount();
  expect(pendingTimers()).toBe(0);
  expect(motionListeners.size).toBe(0);
  render(<CampusCarousel slides={slides.slice(0, 1)} autoplay />);
  expect(pendingTimers()).toBe(0);
  expect(screen.queryByRole('button', { name: 'Pause slideshow' })).toBeNull();
});
