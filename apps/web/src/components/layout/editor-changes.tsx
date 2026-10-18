'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { useConfirmation } from '@/components/ui/confirmation-provider';

/** In-memory warning only: editorial values never enter browser storage. */
export function EditorChanges({ children }: { children: ReactNode }) {
  const container = useRef<HTMLDivElement>(null),
    dirty = useRef(false),
    revision = useRef(0),
    allowed = useRef<HTMLElement | null>(null);
  const [changed, setChanged] = useState(false);
  const confirm = useConfirmation(),
    path = usePathname();
  useEffect(() => {
    revision.current++;
    dirty.current = false;
    // Route commits reset only the departed editor's warning.
    const timer = setTimeout(() => setChanged(dirty.current), 0);
    return () => clearTimeout(timer);
  }, [path]);
  useEffect(() => {
    const pending = new WeakMap<object, number>();
    const saving = (event: Event) => {
      if (event instanceof CustomEvent && event.detail && typeof event.detail === 'object')
        pending.set(event.detail, revision.current);
    };
    const clear = () => {
      dirty.current = false;
      setChanged(false);
    };
    const saved = (event: Event) => {
      if (!(event instanceof CustomEvent) || !event.detail || typeof event.detail !== 'object')
        return;
      const version = pending.get(event.detail);
      pending.delete(event.detail);
      if (version === revision.current) clear();
    };
    const unload = (event: BeforeUnloadEvent) => {
      if (dirty.current) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    const navigate = (event: MouseEvent) => {
      if (
        !dirty.current ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      )
        return;
      const target = event.target.closest<HTMLElement>('a[href], [data-discard-changes]');
      if (!target || target === allowed.current) {
        allowed.current = null;
        return;
      }
      if (
        target instanceof HTMLAnchorElement &&
        (target.target === '_blank' ||
          target.hasAttribute('download') ||
          (target.pathname === location.pathname &&
            target.search === location.search &&
            target.hash))
      )
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
      void confirm({
        title: 'Leave unsaved changes?',
        description:
          'Your changes are only in this tab. Leave to discard them, or cancel and save first.',
        confirmLabel: 'Discard and continue',
        destructive: true,
      }).then((choice) => {
        if (choice && target.isConnected) {
          clear();
          allowed.current = target;
          target.click();
        }
      });
    };
    window.addEventListener('scott:editor-saved', saved);
    window.addEventListener('scott:editor-saving', saving);
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', navigate, true);
    return () => {
      window.removeEventListener('scott:editor-saved', saved);
      window.removeEventListener('scott:editor-saving', saving);
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', navigate, true);
    };
  }, [confirm]);
  return (
    <div
      ref={container}
      onChangeCapture={(event) => {
        const target = event.target;
        if (
          target instanceof HTMLElement &&
          target.closest('form') &&
          !target.closest('.directory-filters, [role="search"]')
        ) {
          dirty.current = true;
          revision.current++;
          setChanged(true);
        }
      }}
    >
      <p className="editor-change-status" aria-live="polite">
        {changed ? 'Unsaved changes · Save before leaving this editor.' : ''}
      </p>
      {children}
    </div>
  );
}
