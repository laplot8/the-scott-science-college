// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, act } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ToastProvider, useToast } from '@/components/ui/toast-provider';
import { ConfirmationProvider, useConfirmation } from '@/components/ui/confirmation-provider';
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
function Notifications() {
  const toast = useToast();
  return (
    <>
      <button onClick={() => toast('Saved test receipt', 'success', { duration: 1000 })}>
        Notify
      </button>
      <button onClick={() => toast('A second notice', 'warning')}>Warn</button>
    </>
  );
}
it('deduplicates, pauses expiration on hover/focus and allows explicit dismissal', async () => {
  vi.useFakeTimers();
  render(
    <ToastProvider>
      <Notifications />
    </ToastProvider>,
  );
  fireEvent.click(screen.getByText('Notify'));
  fireEvent.click(screen.getByText('Notify'));
  expect(screen.getAllByRole('status')).toHaveLength(1);
  const item = screen.getByRole('status');
  fireEvent.mouseEnter(item);
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(screen.getByText('Saved test receipt')).toBeTruthy();
  fireEvent.mouseLeave(item);
  fireEvent.focus(screen.getByLabelText('Dismiss notification'));
  await act(() => vi.advanceTimersByTimeAsync(2000));
  expect(screen.getByText('Saved test receipt')).toBeTruthy();
  fireEvent.blur(screen.getByLabelText('Dismiss notification'));
  await act(() => vi.advanceTimersByTimeAsync(1001));
  expect(screen.queryByText('Saved test receipt')).toBeNull();
  fireEvent.click(screen.getByText('Warn'));
  fireEvent.click(screen.getByLabelText('Dismiss notification'));
  expect(screen.queryByText('A second notice')).toBeNull();
});
it('confirms only an explicit choice and cancels safely with focus return', async () => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.open = true;
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.open = false;
    },
  });
  const chosen = vi.fn();
  function Action() {
    const confirm = useConfirmation();
    return (
      <button
        onClick={async () =>
          chosen(
            await confirm({
              title: 'Archive record?',
              description: 'Withdraw from public view.',
              confirmLabel: 'Archive',
            }),
          )
        }
      >
        Start
      </button>
    );
  }
  render(
    <ConfirmationProvider>
      <Action />
    </ConfirmationProvider>,
  );
  const start = screen.getByText('Start');
  start.focus();
  fireEvent.click(start);
  expect(document.activeElement).toBe(screen.getByText('Cancel'));
  expect(chosen).not.toHaveBeenCalled();
  fireEvent(
    screen.getByRole('alertdialog'),
    new Event('cancel', { bubbles: false, cancelable: true }),
  );
  await act(async () => {});
  expect(chosen).toHaveBeenLastCalledWith(false);
  expect(document.activeElement).toBe(start);
  fireEvent.click(start);
  fireEvent.click(screen.getByText('Archive'));
  await act(async () => {});
  expect(chosen).toHaveBeenLastCalledWith(true);
});
