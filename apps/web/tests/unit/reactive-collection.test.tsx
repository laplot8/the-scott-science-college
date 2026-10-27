// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, act } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ReactiveCollection } from '@/components/sections/reactive-collection';
import Link from 'next/link';
const navigation = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  query: '',
  pending: false,
}));
// Explicit pending/commit control exercises navigation completion rather than jsdom timing.
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useTransition: () => [navigation.pending, (action: () => void) => action()],
}));
const scroll = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({
  useRouter: () => navigation,
  usePathname: () => '/academics',
  useSearchParams: () => new URLSearchParams(navigation.query),
}));
function Controls({ paginationFocusTargetId }: { paginationFocusTargetId?: string } = {}) {
  return (
    <ReactiveCollection
      summary="12 programs found"
      paginationFocusTargetId={paginationFocusTargetId}
    >
      <form action="/academics">
        <label>
          Search programs
          <input name="q" type="search" defaultValue="" />
        </label>
        <input
          type="hidden"
          name="category"
          value={new URLSearchParams(navigation.query).get('category') ?? ''}
          readOnly
        />
        <button type="submit">Search</button>
      </form>
      <nav className="category-tabs">
        <Link href="/academics?category=intermediate">Intermediate</Link>
        <Link href="/academics">All programs</Link>
      </nav>
      <Link href="/academics">Clear filters</Link>
      <h2 id="program-list-title" tabIndex={-1}>
        Explore programs
      </h2>
      <nav className="pagination">
        <Link href="/academics?page=2">Next</Link>
        <Link href="/academics?page=3">Later page</Link>
      </nav>
    </ReactiveCollection>
  );
}
beforeEach(() => {
  vi.useFakeTimers();
  navigation.query = '';
  navigation.pending = false;
  navigation.push.mockClear();
  navigation.replace.mockClear();
  scroll.mockClear();
  HTMLElement.prototype.scrollIntoView = scroll;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
it('debounces rapid typing into one request and keeps the input mounted and focused', () => {
  render(<Controls />);
  const input = screen.getByRole('searchbox');
  input.focus();
  fireEvent.change(input, { target: { value: 'ph' } });
  act(() => {
    vi.advanceTimersByTime(150);
  });
  fireEvent.change(input, { target: { value: '  physics   ' } });
  act(() => {
    vi.advanceTimersByTime(299);
  });
  expect(navigation.replace).not.toHaveBeenCalled();
  act(() => {
    vi.advanceTimersByTime(1);
  });
  expect(navigation.replace).toHaveBeenCalledExactlyOnceWith('/academics?q=physics', {
    scroll: false,
  });
  expect(document.activeElement).toBe(input);
});
it('combines a tab with pending typing and retains that selection during the next request', () => {
  render(<Controls />);
  const input = screen.getByRole('searchbox');
  fireEvent.change(input, { target: { value: 'phys' } });
  fireEvent.click(screen.getByRole('link', { name: 'Intermediate' }));
  expect(navigation.push).toHaveBeenLastCalledWith('/academics?category=intermediate&q=phys', {
    scroll: false,
  });
  fireEvent.change(input, { target: { value: 'physics' } });
  act(() => {
    vi.advanceTimersByTime(300);
  });
  expect(navigation.replace).toHaveBeenLastCalledWith(
    '/academics?q=physics&category=intermediate',
    { scroll: false },
  );
  fireEvent.click(screen.getByRole('link', { name: 'All programs' }));
  expect(navigation.push).toHaveBeenLastCalledWith('/academics?q=physics', { scroll: false });
});
it('reset cancels a pending search, and composition waits for the completed input', () => {
  render(<Controls />);
  const input = screen.getByRole('searchbox');
  fireEvent.compositionStart(input);
  fireEvent.change(input, { target: { value: 'physics' } });
  act(() => {
    vi.advanceTimersByTime(500);
  });
  expect(navigation.replace).not.toHaveBeenCalled();
  fireEvent.compositionEnd(input);
  fireEvent.click(screen.getByRole('link', { name: 'Clear filters' }));
  act(() => {
    vi.advanceTimersByTime(500);
  });
  expect(navigation.replace).not.toHaveBeenCalled();
  expect((input as HTMLInputElement).value).toBe('');
});

it('does not resurrect a cleared hidden category when typing before the new response commits', () => {
  navigation.query = 'category=intermediate';
  render(<Controls />);
  fireEvent.click(screen.getByRole('link', { name: 'Clear filters' }));
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'physics' } });
  act(() => {
    vi.advanceTimersByTime(300);
  });
  expect(navigation.replace).toHaveBeenLastCalledWith('/academics?q=physics', { scroll: false });
});

it('resynchronizes controls when a native answer link changes the URL after a completed search', () => {
  const view = render(<Controls />);
  screen.getByRole('searchbox').focus();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'physics' } });
  act(() => {
    vi.advanceTimersByTime(300);
  });
  navigation.query = 'q=physics';
  view.rerender(<Controls />);
  navigation.query = 'question=approved-answer';
  view.rerender(<Controls />);
  expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('');
});

it('supersedes a pending search even when the newest words equal the committed URL', () => {
  navigation.query = 'q=physics';
  render(<Controls />);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'chemistry' } });
  act(() => {
    vi.advanceTimersByTime(300);
  });
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'physics' } });
  act(() => {
    vi.advanceTimersByTime(300);
  });
  expect(navigation.replace).toHaveBeenLastCalledWith('/academics?q=physics', { scroll: false });
  expect(navigation.replace).toHaveBeenCalledTimes(2);
});

it('focuses and scrolls only after the exact opted-in pagination results commit', () => {
  const view = render(<Controls paginationFocusTargetId="program-list-title" />);
  fireEvent.click(screen.getByRole('link', { name: 'Next' }));
  navigation.pending = true;
  view.rerender(<Controls paginationFocusTargetId="program-list-title" />);
  navigation.query = 'page=2';
  view.rerender(<Controls paginationFocusTargetId="program-list-title" />);
  expect(scroll).not.toHaveBeenCalled();
  navigation.pending = false;
  view.rerender(<Controls paginationFocusTargetId="program-list-title" />);
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Explore programs' }));
  expect(scroll).toHaveBeenCalledExactlyOnceWith({ block: 'start', behavior: 'instant' });
  view.rerender(<Controls paginationFocusTargetId="program-list-title" />);
  expect(scroll).toHaveBeenCalledTimes(1);
});

it('keeps other collections default-off and shared URL arrivals stationary', () => {
  const view = render(<Controls />);
  fireEvent.click(screen.getByRole('link', { name: 'Next' }));
  navigation.query = 'page=2';
  view.rerender(<Controls />);
  expect(scroll).not.toHaveBeenCalled();
  view.unmount();
  render(<Controls paginationFocusTargetId="program-list-title" />);
  expect(scroll).not.toHaveBeenCalled();
  expect(document.activeElement).not.toBe(screen.getByRole('heading'));
});

it.each(['typing', 'composition', 'category', 'clear', 'history'])(
  'cancels a pagination intent when superseded by %s',
  (action) => {
    const view = render(<Controls paginationFocusTargetId="program-list-title" />);
    fireEvent.click(screen.getByRole('link', { name: 'Next' }));
    navigation.pending = true;
    view.rerender(<Controls paginationFocusTargetId="program-list-title" />);
    const input = screen.getByRole('searchbox');
    input.focus();
    if (action === 'typing') fireEvent.change(input, { target: { value: 'Chemistry' } });
    if (action === 'composition') fireEvent.compositionStart(input);
    if (action === 'category') fireEvent.click(screen.getByRole('link', { name: 'Intermediate' }));
    if (action === 'clear') fireEvent.click(screen.getByRole('link', { name: 'Clear filters' }));
    if (action === 'history') fireEvent.popState(window);
    navigation.query = 'page=2';
    navigation.pending = false;
    view.rerender(<Controls paginationFocusTargetId="program-list-title" />);
    expect(scroll).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(input);
  },
);

it('abandons a failed pagination request instead of focusing on a later shared URL', () => {
  const view = render(<Controls paginationFocusTargetId="program-list-title" />);
  fireEvent.click(screen.getByRole('link', { name: 'Next' }));
  navigation.pending = true;
  view.rerender(<Controls paginationFocusTargetId="program-list-title" />);
  navigation.pending = false;
  view.rerender(<Controls paginationFocusTargetId="program-list-title" />);
  navigation.query = 'page=2';
  view.rerender(<Controls paginationFocusTargetId="program-list-title" />);
  expect(scroll).not.toHaveBeenCalled();
});

it('accepts only the latest pagination destination', () => {
  const view = render(<Controls paginationFocusTargetId="program-list-title" />);
  fireEvent.click(screen.getByRole('link', { name: 'Next' }));
  fireEvent.click(screen.getByRole('link', { name: 'Later page' }));
  navigation.query = 'page=3';
  view.rerender(<Controls paginationFocusTargetId="program-list-title" />);
  expect(scroll).toHaveBeenCalledTimes(1);
});

it('does not focus for modified clicks, same-URL pagination or a missing target', () => {
  const view = render(<Controls paginationFocusTargetId="missing-target" />);
  fireEvent.click(screen.getByRole('link', { name: 'Next' }), { ctrlKey: true });
  expect(navigation.push).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('link', { name: 'Next' }));
  navigation.query = 'page=2';
  view.rerender(<Controls paginationFocusTargetId="missing-target" />);
  expect(scroll).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('link', { name: 'Next' }));
  view.rerender(<Controls paginationFocusTargetId="program-list-title" />);
  expect(scroll).not.toHaveBeenCalled();
});
