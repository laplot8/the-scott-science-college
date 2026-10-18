// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, act } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ReactiveCollection } from '@/components/sections/reactive-collection';
import Link from 'next/link';
const navigation = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), query: '' }));
vi.mock('next/navigation', () => ({
  useRouter: () => navigation,
  usePathname: () => '/academics',
  useSearchParams: () => new URLSearchParams(navigation.query),
}));
function Controls() {
  return (
    <ReactiveCollection summary="12 programs found">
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
    </ReactiveCollection>
  );
}
beforeEach(() => {
  vi.useFakeTimers();
  navigation.query = '';
  navigation.push.mockClear();
  navigation.replace.mockClear();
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
