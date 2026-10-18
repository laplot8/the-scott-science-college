'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X, WifiOff } from 'lucide-react';
import { Button } from './button';
export function NoticeBanner({ id, title, body }: { id: string; title: string; body: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    try {
      if (sessionStorage.getItem(`notice-${id}`)) ref.current?.setAttribute('hidden', '');
    } catch {
      /* Storage unavailable: dismissal still works for this page. */
    }
  }, [id]);
  if (hidden) return null;
  return (
    <div ref={ref} className="notice-banner">
      <div className="shell">
        <p>
          <strong>{title}</strong> {body}
        </p>
        <Button
          variant="text"
          aria-label="Dismiss announcement"
          onClick={() => {
            try {
              sessionStorage.setItem(`notice-${id}`, '1');
            } catch {}
            setHidden(true);
            document.querySelector<HTMLAnchorElement>('.brand')?.focus();
          }}
        >
          <X size={18} aria-hidden />
        </Button>
      </div>
    </div>
  );
}
export function RetryPanel({
  title = 'Content is temporarily unavailable',
  children,
}: {
  title?: string;
  children?: ReactNode;
}) {
  return (
    <div className="error-state" role="status">
      <h3>{title}</h3>
      <p>{children ?? 'Check your connection and try again.'}</p>
      <Button variant="outline" onClick={() => location.reload()}>
        Retry
      </Button>
    </div>
  );
}
export const ErrorState = RetryPanel;
export function OfflineStatus() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return offline ? (
    <div className="offline" role="status">
      <WifiOff size={18} aria-hidden />
      You’re offline. Reconnect, then retry your request.
    </div>
  ) : null;
}
