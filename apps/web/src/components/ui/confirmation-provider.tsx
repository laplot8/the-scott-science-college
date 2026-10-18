'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Button } from './button';
import { trapDialogFocus } from './dialog-focus';
type Confirmation = {
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
};
const ConfirmationContext = createContext<(options: Confirmation) => Promise<boolean>>(
  async () => false,
);
export function ConfirmationProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<Confirmation | null>(null);
  const dialog = useRef<HTMLDialogElement>(null),
    cancel = useRef<HTMLButtonElement>(null);
  const resolver = useRef<((choice: boolean) => void) | null>(null),
    trigger = useRef<HTMLElement | null>(null);
  const finish = useCallback((choice: boolean) => {
    const resolve = resolver.current;
    resolver.current = null;
    dialog.current?.close();
    setOptions(null);
    resolve?.(choice);
    if (trigger.current?.isConnected) trigger.current.focus();
  }, []);
  const confirm = useCallback((next: Confirmation) => {
    if (resolver.current) return Promise.resolve(false);
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
      setOptions(next);
    });
  }, []);
  useEffect(() => {
    if (options) {
      dialog.current?.showModal();
      cancel.current?.focus();
    }
  }, [options]);
  useEffect(
    () => () => {
      resolver.current?.(false);
      resolver.current = null;
    },
    [],
  );
  return (
    <ConfirmationContext.Provider value={confirm}>
      {children}
      <dialog
        ref={dialog}
        className="dialog confirmation-dialog"
        role="alertdialog"
        aria-labelledby="confirmation-title"
        aria-describedby="confirmation-description"
        onKeyDown={trapDialogFocus}
        onCancel={(e) => {
          e.preventDefault();
          finish(false);
        }}
        onClose={() => {
          if (resolver.current) finish(false);
        }}
      >
        <p className="eyebrow">
          {options?.destructive ? 'Review this change' : 'Before you continue'}
        </p>
        <h2 id="confirmation-title">{options?.title}</h2>
        <p id="confirmation-description">{options?.description}</p>
        <div className="button-row">
          <Button ref={cancel} type="button" variant="outline" onClick={() => finish(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            className={options?.destructive ? 'button-danger' : ''}
            onClick={() => finish(true)}
          >
            {options?.confirmLabel ?? 'Continue'}
          </Button>
        </div>
      </dialog>
    </ConfirmationContext.Provider>
  );
}
export const useConfirmation = () => useContext(ConfirmationContext);
