'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

/** Coordinate public forward links and restore known history positions after content commits. */
export function RouteScroll() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const query = params.toString();
  const destination = useRef<string | null>(null);
  const positions = useRef(new Map<string, number>());
  const committed = useRef('');
  const entry = useRef('');
  const restoration = useRef<{ key: string; top: number } | null>(null);
  useEffect(() => {
    if (pathname.startsWith('/studio')) return;
    const key = `${pathname}${query ? `?${query}` : ''}`;
    committed.current = key;
    const existing = history.state?.scottPublicScrollKey;
    const id = typeof existing === 'string' ? existing : crypto.randomUUID();
    const localNavigation = destination.current === pathname;
    if (existing !== id || (localNavigation && history.state?.scottCanGoBack !== true))
      history.replaceState(
        {
          ...history.state,
          scottPublicScrollKey: id,
          scottCanGoBack: history.state?.scottCanGoBack === true || localNavigation,
        },
        '',
        location.href,
      );
    entry.current = id;
    if (destination.current !== pathname && restoration.current?.key !== key) return;
    let frame = 0;
    const ready = () => {
      if (!document.querySelector('main h1')) return false;
      frame = requestAnimationFrame(() => {
        const restored = restoration.current?.key === key ? restoration.current : null;
        if (!restored && destination.current !== pathname) return;
        destination.current = null;
        restoration.current = null;
        window.scrollTo({
          top: restored?.top ?? 0,
          behavior:
            restored || matchMedia('(prefers-reduced-motion: reduce)').matches
              ? 'instant'
              : 'smooth',
        });
        if (!restored) document.getElementById('main')?.focus({ preventScroll: true });
      });
      return true;
    };
    if (ready()) return () => cancelAnimationFrame(frame);
    const observer = new MutationObserver(() => {
      if ((!restoration.current && destination.current !== pathname) || ready())
        observer.disconnect();
    });
    const main = document.getElementById('main');
    if (main) observer.observe(main, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [pathname, query]);
  useEffect(() => {
    const cancel = () => {
      destination.current = null;
      restoration.current = null;
    };
    const key = () => {
      const search = new URLSearchParams(location.search).toString();
      return `${location.pathname}${search ? `?${search}` : ''}`;
    };
    const remember = () => {
      if (
        destination.current ||
        restoration.current ||
        key() !== committed.current ||
        history.state?.scottPublicScrollKey !== entry.current
      )
        return;
      positions.current.set(entry.current, scrollY);
      if (positions.current.size > 100)
        positions.current.delete(positions.current.keys().next().value!);
    };
    const restore = (event: PopStateEvent) => {
      destination.current = null;
      const id = event.state?.scottPublicScrollKey;
      const top = typeof id === 'string' ? positions.current.get(id) : undefined;
      restoration.current =
        !location.hash && key() !== committed.current && top !== undefined
          ? { key: key(), top }
          : null;
    };
    function follow(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (
        !link ||
        link.target ||
        link.hasAttribute('download') ||
        link.hasAttribute('data-native-navigation')
      )
        return;
      const url = new URL(link.href);
      if (
        url.origin === location.origin &&
        url.pathname === location.pathname &&
        url.hash &&
        !url.pathname.startsWith('/studio')
      ) {
        const id = decodeURIComponent(url.hash.slice(1));
        const target = document.getElementById(id);
        if (target) {
          event.preventDefault();
          const prefersReduced =
            window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
          target.scrollIntoView({
            block: 'start',
            behavior: prefersReduced ? 'instant' : 'smooth',
          });
          history.pushState(
            { ...history.state, scottHashAnchor: id },
            '',
            `${location.pathname}${location.search}${url.hash}`,
          );
          target.focus({ preventScroll: true });
        }
        return;
      }
      if (
        url.origin !== location.origin ||
        url.pathname === location.pathname ||
        url.hash ||
        url.pathname.startsWith('/api/') ||
        url.pathname.startsWith('/studio') ||
        location.pathname.startsWith('/studio')
      )
        return;
      event.preventDefault();
      remember();
      destination.current = url.pathname;
      router.push(`${url.pathname}${url.search}`, { scroll: false });
    }
    // Capture before Link's handler so it cannot schedule a second navigation/scroll.
    document.addEventListener('click', follow, true);
    // Capture before the router's pop handler commits the new URL/content.
    window.addEventListener('popstate', restore, true);
    window.addEventListener('scroll', remember, { passive: true });
    window.addEventListener('wheel', cancel, { passive: true });
    window.addEventListener('touchstart', cancel, { passive: true });
    return () => {
      document.removeEventListener('click', follow, true);
      window.removeEventListener('popstate', restore, true);
      window.removeEventListener('scroll', remember);
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('touchstart', cancel);
    };
  }, [router]);
  return null;
}
