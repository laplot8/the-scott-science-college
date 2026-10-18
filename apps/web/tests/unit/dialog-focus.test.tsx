// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { trapDialogFocus } from '@/components/ui/dialog-focus';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it('cycles every modal control including links in both directions and skips disabled controls', () => {
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
  render(
    <dialog open onKeyDown={trapDialogFocus}>
      <button>Close</button>
      <button disabled>Unavailable</button>
      <a href="#about">About</a>
      <button>Next</button>
    </dialog>,
  );
  const first = screen.getByRole('button', { name: 'Close' });
  const link = screen.getByRole('link', { name: 'About' });
  const last = screen.getByRole('button', { name: 'Next' });
  first.focus();
  fireEvent.keyDown(first, { key: 'Tab' });
  expect(document.activeElement).toBe(link);
  fireEvent.keyDown(link, { key: 'Tab' });
  expect(document.activeElement).toBe(last);
  fireEvent.keyDown(last, { key: 'Tab' });
  expect(document.activeElement).toBe(first);
  fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
  expect(document.activeElement).toBe(last);
});
