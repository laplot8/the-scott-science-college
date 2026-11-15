'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/** Progressive enhancement: SSR content is always visible, even without JavaScript. */
export function SiteMotion() {
  const pathname = usePathname();
  const revealed = useRef(new WeakSet<Element>());
  useEffect(() => {
    if (pathname.startsWith('/studio') || !('IntersectionObserver' in window)) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const animations = new Set<Animation>();
    const tokens = getComputedStyle(document.body);
    const duration = parseFloat(tokens.getPropertyValue('--public-reveal-duration')) || 360;
    const easing = tokens.getPropertyValue('--ease-out').trim() || 'ease-out';
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          if (preference.matches || revealed.current.has(entry.target)) continue;
          revealed.current.add(entry.target);
          const siblings = entry.target.parentElement?.children;
          const index = siblings ? Array.from(siblings).indexOf(entry.target) % 3 : 0;
          const photographic = !!entry.target.querySelector('img');
          const animation = entry.target.animate(
            [
              { opacity: photographic ? 1 : 0.7, transform: 'translateY(16px)' },
              { opacity: 1, transform: 'translateY(0)' },
            ],
            { duration, delay: photographic ? 0 : index * 60, easing, fill: 'backwards' },
          );
          animations.add(animation);
          animation.onfinish = () => animations.delete(animation);
          animation.oncancel = () => animations.delete(animation);
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px 120px 0px' },
    );
    const selector =
      '[data-reveal], .section-heading, .intro-grid, .narrative-row, .academic-card, .feature-card, .editorial-card, .leadership-profile, .gallery-grid > li, .admissions-steps > li, .contact-callout, .vacancy-card';
    const observed = new WeakSet<Element>();
    function observe(root: Element) {
      const candidates = [...root.querySelectorAll(selector)];
      if (root.matches(selector)) candidates.unshift(root);
      candidates.forEach((element) => {
        // Animate one containing block, avoiding nested transforms on the same content.
        if (observed.has(element) || element.parentElement?.closest(selector)) return;
        observed.add(element);
        if (revealed.current.has(element)) return;
        // Above-fold content never delays LCP. Lower sections animate once as they enter.
        if (element.getBoundingClientRect().top < window.innerHeight) revealed.current.add(element);
        else observer.observe(element);
      });
    }
    const main = document.querySelector('main');
    const added = new Set<Element>();
    let frame = 0;
    const mutations = new MutationObserver((records) => {
      for (const record of records)
        for (const node of record.addedNodes) if (node instanceof Element) added.add(node);
      if (added.size && !frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          for (const node of added) if (node.isConnected) observe(node);
          added.clear();
        });
    });
    if (main) {
      observe(main);
      mutations.observe(main, { childList: true, subtree: true });
    }
    const stop = () => {
      if (preference.matches) animations.forEach((animation) => animation.cancel());
    };
    preference.addEventListener('change', stop);
    return () => {
      observer.disconnect();
      mutations.disconnect();
      cancelAnimationFrame(frame);
      added.clear();
      preference.removeEventListener('change', stop);
      animations.forEach((animation) => animation.cancel());
    };
  }, [pathname]);
  return null;
}
