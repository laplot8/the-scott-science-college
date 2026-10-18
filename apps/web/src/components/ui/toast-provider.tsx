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
import { X } from 'lucide-react';
type Tone = 'success' | 'error' | 'info' | 'warning' | 'pending';
type Options = { duration?: number; key?: string };
type Toast = { id: number; message: string; tone: Tone; duration: number; key: string };
const ToastContext = createContext<(message: string, tone?: Tone, options?: Options) => void>(
  () => {},
);
function ToastItem({ toast, dismiss }: { toast: Toast; dismiss: (id: number) => void }) {
  const remaining = useRef(toast.duration),
    started = useRef(0),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hovering = useRef(false),
    focused = useRef(false);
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
    )
      return;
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
      className={`toast toast-${toast.tone}`}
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
      <span>
        <strong className="toast-label">
          {toast.tone === 'pending' ? 'In progress' : toast.tone}
        </strong>
        {toast.message}
      </span>
      <button type="button" aria-label="Dismiss notification" onClick={() => dismiss(toast.id)}>
        <X size={18} aria-hidden />
      </button>
    </div>
  );
}
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const count = useRef(0);
  const dismiss = useCallback(
    (id: number) => setToasts((old) => old.filter((t) => t.id !== id)),
    [],
  );
  const notify = useCallback((message: string, tone: Tone = 'info', options: Options = {}) => {
    const key = options.key ?? `${tone}:${message}`;
    const duration =
      options.duration === 0
        ? 0
        : Math.min(60000, Math.max(1000, options.duration ?? (tone === 'error' ? 12000 : 8000)));
    setToasts((old) =>
      old.some((t) => t.key === key)
        ? old
        : [...old.slice(-2), { id: ++count.current, message, tone, duration, key }],
    );
  }, []);
  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toast-region" role="region" aria-label="Notifications">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} dismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
export const useToast = () => useContext(ToastContext);
