// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SafeBackLink } from '@/components/ui/safe-back-link';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  history.replaceState(null, '');
});

it('uses a real home fallback for direct or externally referred visits', () => {
  vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://outside.example/path');
  vi.spyOn(history, 'length', 'get').mockReturnValue(3);
  const back = vi.spyOn(history, 'back').mockImplementation(() => undefined);
  render(<SafeBackLink />);
  const link = screen.getByRole('link', { name: 'Go Back' });
  expect(link.getAttribute('href')).toBe('/');
  expect(link.hasAttribute('data-native-navigation')).toBe(true);
  const event = new MouseEvent('click', { bubbles: true, cancelable: true });
  link.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(false);
  expect(back).not.toHaveBeenCalled();
});

it('goes back after a recorded internal navigation', () => {
  vi.spyOn(history, 'length', 'get').mockReturnValue(2);
  history.replaceState({ scottCanGoBack: true }, '');
  const back = vi.spyOn(history, 'back').mockImplementation(() => undefined);
  render(<SafeBackLink />);
  fireEvent.click(screen.getByRole('link', { name: 'Go Back' }));
  expect(back).toHaveBeenCalledOnce();
});

it('falls back to home if the tab has no earlier history entry', () => {
  vi.spyOn(history, 'length', 'get').mockReturnValue(1);
  history.replaceState({ scottCanGoBack: true }, '');
  const back = vi.spyOn(history, 'back').mockImplementation(() => undefined);
  render(<SafeBackLink />);
  fireEvent.click(screen.getByRole('link', { name: 'Go Back' }), { ctrlKey: true });
  expect(back).not.toHaveBeenCalled();
});
