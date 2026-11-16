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

export type ToastTone = 'success' | 'error' | 'info' | 'warning';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastOptions {
  duration?: number;
  key?: string;
  action?: ToastAction;
}

export interface ToastItemData {
  id: number;
  message: string;
  tone: ToastTone;
  duration: number;
  key: string;
  action?: ToastAction;
}

type NotifyFn = (message: string, tone?: ToastTone, options?: ToastOptions) => void;

const ToastContext = createContext<NotifyFn>(() => {});

function ToastItem({ toast, dismiss }: { toast: ToastItemData; dismiss: (id: number) => void }) {
  const remaining = useRef(toast.duration);
  const started = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hovering = useRef(false);
  const focused = useRef(false);

  const pause = useCallback(() => {
    if (timer.current !== undefined) {
      clearTimeout(timer.current);
      timer.current = undefined;
      remaining.current = Math.max(0, remaining.current - (Date.now() - started.current));
    }
  }, []);

  const resume = useCallback(() => {
    if (
      !toast.duration ||
      hovering.current ||
      focused.current ||
      document.hidden ||
      timer.current !== undefined
    ) {
      return;
    }
    started.current = Date.now();
    timer.current = setTimeout(() => dismiss(toast.id), remaining.current);
  }, [dismiss, toast.id, toast.duration]);

  useEffect(() => {
    const visibility = () => (document.hidden ? pause() : resume());
    resume();
    document.addEventListener('visibilitychange', visibility);
    return () => {
      pause();
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [pause, resume]);

  return (
    <div
      className={`erp-toast erp-toast--${toast.tone}`}
      role={toast.tone === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => {
        hovering.current = true;
        pause();
      }}
      onMouseLeave={() => {
        hovering.current = false;
        resume();
      }}
      onFocus={() => {
        focused.current = true;
        pause();
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          focused.current = false;
          resume();
        }
      }}
    >
      <div className="erp-toast-body">
        <span className="erp-toast-icon" aria-hidden="true">
          {toast.tone === 'success' && '✓'}
          {toast.tone === 'error' && '✕'}
          {toast.tone === 'warning' && '⚠'}
          {toast.tone === 'info' && 'ℹ'}
        </span>
        <div className="erp-toast-message">
          <strong className="erp-toast-title">
            {toast.tone === 'success' && 'Success'}
            {toast.tone === 'error' && 'Action Required'}
            {toast.tone === 'warning' && 'Notice'}
            {toast.tone === 'info' && 'Information'}
          </strong>
          <p>{toast.message}</p>
        </div>
      </div>
      <div className="erp-toast-actions">
        {toast.action && (
          <button
            type="button"
            className="erp-toast-action-btn"
            onClick={() => {
              toast.action?.onClick();
              dismiss(toast.id);
            }}
          >
            {toast.action.label}
          </button>
        )}
        <button
          type="button"
          className="erp-toast-close"
          aria-label="Dismiss notification"
          onClick={() => dismiss(toast.id)}
        >
          ×
        </button>
      </div>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItemData[]>([]);
  const count = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((old) => old.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, tone: ToastTone = 'info', options: ToastOptions = {}) => {
      const key = options.key ?? `${tone}:${message}`;
      const duration =
        options.duration === 0
          ? 0
          : Math.min(60000, Math.max(1000, options.duration ?? (tone === 'error' ? 10000 : 5000)));

      setToasts((old) =>
        old.some((t) => t.key === key)
          ? old
          : [
              ...old.slice(-3),
              {
                id: ++count.current,
                message,
                tone,
                duration,
                key,
                action: options.action,
              },
            ],
      );
    },
    [],
  );

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="erp-toast-container" role="region" aria-label="Notifications">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} dismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
