import type { KeyboardEvent } from 'react';
// Native modal inertness handles background interaction; wrap Tab explicitly
// so focus also stays in the dialog instead of moving into browser chrome.
export function trapDialogFocus(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== 'Tab') return;
  const controls = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(
      'a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]',
    ),
  ).filter((el) => !el.hidden && el.tabIndex >= 0 && el.getClientRects().length > 0);
  const first = controls[0],
    last = controls.at(-1);
  if (!first || !last) return;
  // Explicit progression also supports Safari configurations that skip links
  // during native Tab navigation; the modal's complete control order is stable.
  const current = controls.indexOf(document.activeElement as HTMLElement);
  const next =
    current < 0
      ? event.shiftKey
        ? controls.length - 1
        : 0
      : (current + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
  event.preventDefault();
  controls[next]?.focus();
}
