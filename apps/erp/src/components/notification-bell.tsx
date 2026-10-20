'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { inbox } from '@/server/communications/service';
import { useDomainView } from './use-domain-view';
import { useDomainAction, Feedback } from './domain-forms';
export function NotificationBell({ csrf }: { csrf: string }) {
  const [open, setOpen] = useState(false),
    view = useDomainView<Awaited<ReturnType<typeof inbox>>>('communications', 'inbox'),
    action = useDomainAction('communications', csrf);
  const { reload } = view;
  useEffect(() => {
    window.addEventListener('erp-notifications-updated', reload);
    return () => window.removeEventListener('erp-notifications-updated', reload);
  }, [reload]);
  return (
    <div className="notification-bell">
      <button
        aria-expanded={open}
        aria-controls="private-notification-panel"
        onClick={() => {
          setOpen((v) => !v);
          view.reload();
        }}
      >
        Notifications ({view.data?.unread ?? 0})
      </button>
      {open && (
        <section id="private-notification-panel" aria-label="Private notification inbox">
          <h2>Private notifications</h2>
          <Feedback error={view.error || action.error} message={action.message} />
          <button disabled={view.loading} onClick={view.reload}>
            Refresh notification inbox
          </button>
          {view.loading && <p role="status">Loading notifications…</p>}
          {view.data?.notifications.length === 0 && <p>No recorded notifications.</p>}
          <ul>
            {view.data?.notifications.map((n) => (
              <li key={n.id}>
                {n.href ? <Link href={n.href}>{n.title}</Link> : <span>{n.title}</span>}
                <p>
                  {n.readAt
                    ? `Read ${new Intl.DateTimeFormat('en-PK', { timeZone: 'Asia/Karachi', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(n.readAt))}`
                    : 'Unread'}
                </p>
                {!n.readAt && (
                  <button
                    disabled={action.busy}
                    onClick={async () => {
                      if (
                        await action.run(
                          `notifications/${n.id}/read`,
                          {},
                          'POST',
                          'Notification marked as read.',
                        )
                      )
                        view.reload();
                    }}
                  >
                    Mark notification read
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
