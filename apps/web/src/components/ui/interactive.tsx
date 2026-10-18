'use client';
import { useId, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from './button';
import { trapDialogFocus } from './dialog-focus';
export function Dialog({
  label,
  trigger,
  children,
  alert = false,
}: {
  label: string;
  trigger: string;
  children: ReactNode;
  alert?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  return (
    <>
      <Button ref={triggerRef} variant="outline" onClick={() => ref.current?.showModal()}>
        {trigger}
      </Button>
      <dialog
        ref={ref}
        role={alert ? 'alertdialog' : undefined}
        aria-labelledby={titleId}
        className="dialog"
        onKeyDown={trapDialogFocus}
        onClose={() => triggerRef.current?.focus()}
      >
        <div className="dialog-heading">
          <h2 id={titleId}>{label}</h2>
          <Button variant="text" aria-label="Close dialog" onClick={() => ref.current?.close()}>
            <X size={20} aria-hidden />
          </Button>
        </div>
        {children}
        <Button onClick={() => ref.current?.close()}>Close</Button>
      </dialog>
    </>
  );
}
export const AlertDialog = (p: Omit<Parameters<typeof Dialog>[0], 'alert'>) => (
  <Dialog {...p} alert />
);
export function Tabs({ items }: { items: { label: string; content: ReactNode }[] }) {
  const [active, setActive] = useState(0);
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  return (
    <div className="tabs">
      <div role="tablist" aria-label="Content categories">
        {items.map((item, i) => (
          <button
            key={item.label}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={`${id}-tab-${i}`}
            aria-controls={`${id}-panel-${i}`}
            role="tab"
            aria-selected={active === i}
            tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(e) => {
              let target = i;
              if (e.key === 'ArrowRight') target = (i + 1) % items.length;
              else if (e.key === 'ArrowLeft') target = (i - 1 + items.length) % items.length;
              else if (e.key === 'Home') target = 0;
              else if (e.key === 'End') target = items.length - 1;
              else return;
              e.preventDefault();
              setActive(target);
              refs.current[target]?.focus();
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      {items.map((item, i) => (
        <div
          key={item.label}
          role="tabpanel"
          id={`${id}-panel-${i}`}
          aria-labelledby={`${id}-tab-${i}`}
          hidden={active !== i}
          tabIndex={0}
        >
          {item.content}
        </div>
      ))}
    </div>
  );
}
export function Tooltip({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <span
      className="tooltip-wrap"
      tabIndex={0}
      aria-describedby={id}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false);
      }}
    >
      {children}
      <span role="tooltip" id={id} hidden={!open} style={{ display: open ? 'block' : 'none' }}>
        {label}
      </span>
    </span>
  );
}
export { ToastProvider, useToast } from './toast-provider';
export { Accordion } from './accordion';
export { Alert } from './alert';
export { NoticeBanner, RetryPanel, ErrorState, OfflineStatus } from './site-feedback';
export { ImageWrapper } from './image-wrapper';
import { ImageWrapper } from './image-wrapper';
export function AccessibleLightbox({
  image,
}: {
  image: { src: string; alt: string; width: number; height: number };
}) {
  return (
    <Dialog label={image.alt} trigger="View photograph">
      <ImageWrapper {...image} />
    </Dialog>
  );
}
