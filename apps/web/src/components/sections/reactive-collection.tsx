'use client';

import { useEffect, useRef, useTransition, type ReactNode } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useClientReady } from '@/components/ui/use-client-ready';

/** Keep server-rendered, paginated collections and native GET fallbacks; enhance only controls. */
export function ReactiveCollection({
  children,
  summary,
  paginationFocusTargetId,
  paginationScrollBehavior = 'instant',
}: {
  children: ReactNode;
  summary: string;
  paginationFocusTargetId?: string;
  paginationScrollBehavior?: ScrollBehavior;
}) {
  const router = useRouter();
  const ready = useClientReady();
  const pathname = usePathname();
  const params = useSearchParams();
  const region = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requested = useRef<string | null>(null);
  const composing = useRef(false);
  const restoring = useRef(false);
  const synchronized = useRef(false);
  const paginationArrival = useRef<{ query: string; pathname: string; target: string } | null>(
    null,
  );
  const [pending, startTransition] = useTransition();
  const serialized = params.toString();

  useEffect(() => {
    const cancel = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      requested.current = null;
      restoring.current = true;
      paginationArrival.current = null;
    };
    window.addEventListener('popstate', cancel);
    return () => {
      cancel();
      window.removeEventListener('popstate', cancel);
    };
  }, []);

  useEffect(() => {
    // A slower response must never replace newer typing. History and discrete filters resync controls.
    if (timer.current || (requested.current !== null && requested.current !== serialized)) return;
    const preserveFocused =
      !restoring.current && (!synchronized.current || requested.current !== null);
    region.current?.querySelectorAll<HTMLFormElement>('form').forEach((form) => {
      for (const control of Array.from(form.elements)) {
        if (!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement))
          continue;
        if (control.type === 'hidden' || (preserveFocused && document.activeElement === control))
          continue;
        control.value = params.get(control.name) ?? '';
      }
    });
    restoring.current = false;
    synchronized.current = true;
    requested.current = null;
  }, [serialized, params]);

  useEffect(() => {
    const arrival = paginationArrival.current;
    if (!arrival || pending) return;
    // Only the exact pagination request may consume this intent after its results commit.
    // Failed, superseded and history navigations must never move focus later.
    paginationArrival.current = null;
    if (
      arrival.query !== serialized ||
      arrival.pathname !== pathname ||
      arrival.target !== paginationFocusTargetId
    )
      return;
    const target = document.getElementById(arrival.target);
    if (!target || !region.current?.contains(target)) return;
    target.focus({ preventScroll: true });
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const behavior = prefersReduced ? 'instant' : paginationScrollBehavior;
    target.scrollIntoView({ block: 'start', behavior });
  }, [serialized, pathname, pending, paginationFocusTargetId, paginationScrollBehavior]);

  function navigate(query: URLSearchParams, replace: boolean, pagination = false) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    for (const [key, value] of [...query]) {
      const clean = value.trim().replace(/\s+/g, ' ');
      if (clean) query.set(key, clean);
      else query.delete(key);
    }
    const next = query.toString();
    const supersedes = requested.current !== null && requested.current !== next;
    paginationArrival.current =
      pagination && paginationFocusTargetId && next !== serialized
        ? { query: next, pathname, target: paginationFocusTargetId }
        : null;
    if (next === serialized && !supersedes) {
      requested.current = null;
      return;
    }
    requested.current = next;
    const href = `${pathname}${query.size ? `?${query}` : ''}`;
    startTransition(() => {
      if (replace) router.replace(href, { scroll: false });
      else router.push(href, { scroll: false });
    });
  }

  function update(form: HTMLFormElement, immediate: boolean) {
    paginationArrival.current = null;
    if (timer.current) clearTimeout(timer.current);
    const query = new URLSearchParams();
    new FormData(form).forEach((value, key) => {
      if (typeof value === 'string') {
        const control = form.elements.namedItem(key);
        const latest = new URLSearchParams(requested.current ?? serialized);
        query.set(
          key,
          control instanceof HTMLInputElement && control.type === 'hidden'
            ? (latest.get(key) ?? (requested.current !== null && key !== 'limit' ? '' : value))
            : value,
        );
      }
    });
    query.delete('page');
    query.delete('question');
    if (immediate) navigate(query, false);
    else timer.current = setTimeout(() => navigate(query, true), 300);
  }

  return (
    <div
      ref={region}
      className="reactive-collection"
      data-enhanced={ready || undefined}
      aria-busy={pending}
      onCompositionStart={() => {
        composing.current = true;
        paginationArrival.current = null;
      }}
      onCompositionEnd={(event) => {
        composing.current = false;
        const target = event.target;
        if (target instanceof HTMLInputElement && target.form) update(target.form, false);
      }}
      onChange={(event) => {
        const target = event.target;
        if (composing.current) return;
        if (
          (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) &&
          target.form
        )
          update(target.form, target instanceof HTMLSelectElement);
      }}
      onSubmit={(event) => {
        if (event.target instanceof HTMLFormElement) {
          event.preventDefault();
          update(event.target, true);
        }
      }}
      onClickCapture={(event) => {
        if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
          return;
        const link = event.target instanceof Element ? event.target.closest('a') : null;
        if (!link || link.target || link.hasAttribute('download')) return;
        const url = new URL(link.href);
        if (url.origin !== location.origin || url.pathname !== pathname) return;
        if (url.searchParams.has('question')) {
          if (timer.current) clearTimeout(timer.current);
          timer.current = null;
          requested.current = null;
          return;
        }
        if (url.hash && !url.search) return;
        event.preventDefault();
        // Combine freshly typed words with a category/page, even before the debounce expires.
        const input = region.current?.querySelector<HTMLInputElement>('input[name="q"]');
        const filter = link.closest('.category-tabs, .news-filters, .faq-categories, .pagination');
        if ((url.search || filter) && input) url.searchParams.set('q', input.value);
        if (!url.search && !filter)
          region.current?.querySelectorAll<HTMLFormElement>('form').forEach((form) => {
            for (const control of Array.from(form.elements))
              if (
                (control instanceof HTMLInputElement || control instanceof HTMLSelectElement) &&
                control.type !== 'hidden'
              )
                control.value = '';
          });
        navigate(url.searchParams, false, !!link.closest('.pagination'));
      }}
    >
      <p className="collection-status" role="status" aria-live="polite" aria-atomic="true">
        {pending ? 'Updating results…' : summary}
      </p>
      {children}
    </div>
  );
}
