'use client';

import { useState, useRef, useEffect, useCallback, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export type AccordionItem = {
  title: string;
  content: ReactNode;
  id?: string;
  defaultOpen?: boolean;
};

export function Accordion({
  items,
  className = '',
  allowMultiple = false,
}: {
  items: AccordionItem[];
  className?: string;
  allowMultiple?: boolean;
}) {
  const getItemKey = useCallback((item: AccordionItem, index: number) => {
    return item.id ?? `accordion-item-${index}`;
  }, []);

  // Compute default open key if any
  const defaultItem = !allowMultiple ? items.find((item) => item.defaultOpen) : undefined;
  const currentDefaultKey = defaultItem
    ? (defaultItem.id ?? `accordion-item-${items.indexOf(defaultItem)}`)
    : null;

  // Single-open controlled active item ID (default behavior across the site)
  const [activeId, setActiveId] = useState<string | null>(currentDefaultKey);
  const [closingId, setClosingId] = useState<string | null>(null);
  const [prevDefaultKey, setPrevDefaultKey] = useState<string | null>(currentDefaultKey);

  // Sync activeId when defaultOpen item changes (e.g. hash/query navigation) without cascading effect
  if (currentDefaultKey !== prevDefaultKey) {
    setPrevDefaultKey(currentDefaultKey);
    if (currentDefaultKey) {
      setActiveId(currentDefaultKey);
      setClosingId(null);
    }
  }

  // Opt-in multiple open support
  const [multiActiveIds, setMultiActiveIds] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    if (!allowMultiple) return initial;
    items.forEach((item, index) => {
      if (item.defaultOpen) {
        initial.add(item.id ?? `accordion-item-${index}`);
      }
    });
    return initial;
  });
  const [multiClosingIds, setMultiClosingIds] = useState<Set<string>>(new Set());

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const handleToggle = useCallback(
    (key: string) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

      if (!allowMultiple) {
        setActiveId((currentActive) => {
          // If clicked item is already active, close it
          if (currentActive === key) {
            if (prefersReduced) {
              setClosingId(null);
              return null;
            }
            setClosingId(key);
            timerRef.current = setTimeout(() => {
              setClosingId(null);
              timerRef.current = null;
            }, 260);
            return null;
          }

          // If another item was active, animate it closed while the new one opens
          if (currentActive) {
            if (prefersReduced) {
              setClosingId(null);
            } else {
              setClosingId(currentActive);
              timerRef.current = setTimeout(() => {
                setClosingId(null);
                timerRef.current = null;
              }, 260);
            }
          } else {
            setClosingId(null);
          }

          return key;
        });
      } else {
        setMultiActiveIds((prev) => {
          const next = new Set(prev);
          const isCurrentlyOpen = next.has(key);
          if (isCurrentlyOpen) {
            next.delete(key);
            if (!prefersReduced) {
              setMultiClosingIds((c) => new Set(c).add(key));
              timerRef.current = setTimeout(() => {
                setMultiClosingIds((c) => {
                  const updated = new Set(c);
                  updated.delete(key);
                  return updated;
                });
                timerRef.current = null;
              }, 260);
            }
          } else {
            next.add(key);
            setMultiClosingIds((c) => {
              const updated = new Set(c);
              updated.delete(key);
              return updated;
            });
          }
          return next;
        });
      }
    },
    [allowMultiple],
  );

  return (
    <div className={`accordion ${className}`.trim()}>
      {items.map((item, index) => {
        const key = getItemKey(item, index);
        const isOpen = allowMultiple ? multiActiveIds.has(key) : activeId === key;
        const isClosing = allowMultiple ? multiClosingIds.has(key) : closingId === key;

        return (
          <AccordionRow
            key={key}
            item={item}
            itemKey={key}
            isOpen={isOpen}
            isClosing={isClosing}
            onToggle={handleToggle}
          />
        );
      })}
    </div>
  );
}

function AccordionRow({
  item,
  itemKey,
  isOpen,
  isClosing,
  onToggle,
}: {
  item: AccordionItem;
  itemKey: string;
  isOpen: boolean;
  isClosing: boolean;
  onToggle: (key: string) => void;
}) {
  const detailsRef = useRef<HTMLDetailsElement>(null);

  function handleClick(e: React.MouseEvent) {
    e.preventDefault();
    onToggle(itemKey);
  }

  const visuallyOpen = isOpen && !isClosing;
  const isDetailsOpen = isOpen || isClosing;

  return (
    <details
      ref={detailsRef}
      id={item.id}
      open={isDetailsOpen}
      data-open={visuallyOpen ? 'true' : 'false'}
      data-closing={isClosing ? 'true' : undefined}
      className={`accordion-item ${visuallyOpen ? 'is-open' : 'is-closed'}`}
    >
      <summary onClick={handleClick} aria-expanded={visuallyOpen}>
        <span className="accordion-title">{item.title}</span>
        <ChevronDown size={20} aria-hidden className="accordion-chevron" />
      </summary>
      <div className="accordion-content-wrapper" aria-hidden={!visuallyOpen}>
        <div className="accordion-body">{item.content}</div>
      </div>
    </details>
  );
}
