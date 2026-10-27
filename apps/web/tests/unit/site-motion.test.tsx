// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ path: '/', reduced: false }));
vi.mock('next/navigation', () => ({ usePathname: () => state.path }));
import { SiteMotion } from '@/components/layout/site-motion';
let notify: IntersectionObserverCallback;
const observe = vi.fn(),
  disconnect = vi.fn(),
  unobserve = vi.fn();
const cancel = vi.fn();
const animate = vi.fn<
  (
    frames: Keyframe[],
    options: KeyframeAnimationOptions,
  ) => { cancel: typeof cancel; onfinish: null; oncancel: null }
>(() => ({ cancel, onfinish: null, oncancel: null }));
let preferenceChange: (() => void) | undefined;
beforeEach(() => {
  state.path = '/';
  state.reduced = false;
  vi.clearAllMocks();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback) {
        notify = callback;
      }
      observe = observe;
      unobserve = unobserve;
      disconnect = disconnect;
    },
  );
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      get matches() {
        return state.reduced;
      },
      addEventListener: (_event: string, cb: () => void) => {
        preferenceChange = cb;
      },
      removeEventListener: vi.fn(),
    })),
  );
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    top: 2000,
    bottom: 2100,
    left: 0,
    right: 200,
    width: 200,
    height: 100,
    x: 0,
    y: 2000,
    toJSON: () => ({}),
  });
  Object.defineProperty(HTMLElement.prototype, 'animate', { value: animate, configurable: true });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function scene() {
  return render(
    <main>
      <article className="academic-card">
        <h2>ISOLATED TEST visible content</h2>
      </article>
      <SiteMotion />
    </main>,
  );
}
function enter(target: Element) {
  act(() =>
    notify(
      [{ target, isIntersecting: true } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    ),
  );
}
it('leaves SSR content visible, reveals once with transform/opacity, and cleans up', () => {
  const ui = scene();
  const card = ui.container.querySelector('article')!;
  expect(card.style.opacity).toBe('');
  expect(card.style.visibility).toBe('');
  expect(observe).toHaveBeenCalledWith(card);
  enter(card);
  enter(card);
  expect(animate).toHaveBeenCalledTimes(1);
  expect(animate.mock.calls[0]?.[0]).toEqual([
    { opacity: 0.7, transform: 'translateY(16px)' },
    { opacity: 1, transform: 'translateY(0)' },
  ]);
  expect(animate.mock.calls[0]?.[1]).toMatchObject({ duration: 360, delay: 0, fill: 'backwards' });
  ui.unmount();
  expect(cancel).toHaveBeenCalled();
  expect(disconnect).toHaveBeenCalled();
});
it('skips nonessential reveals with reduced motion and cancels when that preference changes', () => {
  state.reduced = true;
  const ui = scene();
  enter(ui.container.querySelector('article')!);
  expect(animate).not.toHaveBeenCalled();
  ui.unmount();
  state.reduced = false;
  const next = scene();
  enter(next.container.querySelector('article')!);
  expect(animate).toHaveBeenCalledOnce();
  state.reduced = true;
  act(() => preferenceChange?.());
  expect(cancel).toHaveBeenCalled();
});
it('does not attach observers or animations to studio routes', () => {
  state.path = '/studio/news';
  scene();
  expect(observe).not.toHaveBeenCalled();
  expect(animate).not.toHaveBeenCalled();
});
it('keeps content available when IntersectionObserver is unavailable', () => {
  vi.stubGlobal('IntersectionObserver', undefined);
  delete (window as unknown as { IntersectionObserver?: unknown }).IntersectionObserver;
  const ui = scene();
  expect(ui.container.querySelector('article')?.textContent).toContain('visible content');
  expect(animate).not.toHaveBeenCalled();
});
