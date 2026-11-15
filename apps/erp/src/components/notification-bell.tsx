'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { inbox } from '@/server/communications/service';
import { useDomainView } from './use-domain-view';
import { useDomainAction, Feedback } from './domain-forms';
import { OfficeBadge, OfficeEmpty, OfficeTime } from './office-presentation';

function useNotificationInbox(csrf: string) {
  const view = useDomainView<Awaited<ReturnType<typeof inbox>>>('communications', 'inbox');
  const action = useDomainAction('communications', csrf);
  const { reload } = view;
  useEffect(() => {
    window.addEventListener('erp-notifications-updated', reload);
    return () => window.removeEventListener('erp-notifications-updated', reload);
  }, [reload]);
  async function read(id: string) {
    const result = await action.run(
      `notifications/${id}/read`,
      {},
      'POST',
      'Notification marked as read.',
    );
    if (result) window.dispatchEvent(new Event('erp-notifications-updated'));
    return !!result;
  }
  return { view, action, read };
}

function NotificationItems({
  inboxState,
  workspace = false,
}: {
  inboxState: ReturnType<typeof useNotificationInbox>;
  workspace?: boolean;
}) {
  const { view, action, read } = inboxState;
  return (
    <>
      <Feedback error={view.error || action.error} message={action.message} />
      {view.loading && <p role="status">Loading notifications…</p>}
      {view.data?.notifications.length === 0 &&
        (workspace ? (
          <OfficeEmpty icon="/communications" title="No notifications yet">
            New notices and support updates will appear here when available.
          </OfficeEmpty>
        ) : (
          <p>No recorded notifications.</p>
        ))}
      {!!view.data?.notifications.length && (
        <ul className={workspace ? 'office-list office-clean-list' : undefined}>
          {view.data.notifications.map((n) => (
            <li
              key={n.id}
              tabIndex={-1}
              className={workspace ? 'office-record' : undefined}
              data-unread={workspace && !n.readAt ? 'true' : undefined}
            >
              <div className={workspace ? 'office-heading' : undefined}>
                {n.href ? (
                  <Link
                    className={workspace ? 'office-link' : undefined}
                    href={n.href}
                    prefetch={false}
                  >
                    {n.title}
                  </Link>
                ) : (
                  <strong>{n.title}</strong>
                )}
                {workspace && <OfficeBadge label={n.readAt ? 'Read' : 'Unread'} />}
              </div>
              <p className={workspace ? 'office-meta' : undefined}>
                {workspace ? (
                  <>
                    Received <OfficeTime value={n.createdAt} />
                    {n.readAt && (
                      <>
                        {' '}
                        · Read <OfficeTime value={n.readAt} />
                      </>
                    )}
                  </>
                ) : n.readAt ? (
                  <>
                    Read <OfficeTime value={n.readAt} />
                  </>
                ) : (
                  'Unread'
                )}
              </p>
              {!n.readAt && (
                <button
                  type="button"
                  className={workspace ? 'secondary' : undefined}
                  disabled={action.busy}
                  onClick={async (event) => {
                    const button = event.currentTarget;
                    const row = button.closest('li');
                    const moveFocus = document.activeElement === button;
                    if (
                      (await read(n.id)) &&
                      moveFocus &&
                      [button, document.body].includes(document.activeElement as HTMLElement)
                    ) {
                      (row?.querySelector('a') ?? row)?.focus();
                    }
                  }}
                >
                  {workspace ? 'Mark as read' : 'Mark notification read'}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function NotificationsWorkspace({ csrf }: { csrf: string }) {
  const inboxState = useNotificationInbox(csrf);
  const { view } = inboxState;
  return (
    <section className="office-panel" aria-labelledby="office-notifications-title">
      <div className="office-heading">
        <div>
          <h2 id="office-notifications-title">Notifications</h2>
          {view.data && <p className="office-meta">{view.data.unread} unread</p>}
        </div>
        <button type="button" className="secondary" disabled={view.loading} onClick={view.reload}>
          Refresh notifications
        </button>
      </div>
      <NotificationItems inboxState={inboxState} workspace />
    </section>
  );
}

export function NotificationBell({ csrf }: { csrf: string }) {
  const [open, setOpen] = useState(false);
  const inboxState = useNotificationInbox(csrf);
  const { view } = inboxState;
  return (
    <div className="notification-bell">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? 'private-notification-panel' : undefined}
        onClick={() => {
          if (!open) view.reload();
          setOpen(!open);
        }}
      >
        Notifications{view.data ? ` (${view.data.unread})` : ''}
      </button>
      {open && (
        <section id="private-notification-panel" aria-label="Private notification inbox">
          <h2>Private notifications</h2>
          <button type="button" disabled={view.loading} onClick={view.reload}>
            Refresh notification inbox
          </button>
          <NotificationItems inboxState={inboxState} />
        </section>
      )}
    </div>
  );
}
