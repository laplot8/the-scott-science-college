'use client';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import type { sessionView } from '@/server/identity/auth';
import { NotificationBell } from './notification-bell';
import { domainApi, useHydrated } from './domain-forms';
import { WorkspaceIcon } from './workspace-icon';
import { isCurrentRoute } from './navigation-groups';
import { workspaceLinks } from './workspace-links';
type Me = Awaited<ReturnType<typeof sessionView>>;
const mobileQuery = '(max-width: 800px)';
const subscribe = (change: () => void) => {
  const query = window.matchMedia(mobileQuery);
  query.addEventListener('change', change);
  return () => query.removeEventListener('change', change);
};
export function SessionNavigation({ me }: { me: Me }) {
  const hydrated = useHydrated(),
    router = useRouter(),
    pathname = usePathname(),
    id = useId(),
    trigger = useRef<HTMLButtonElement>(null),
    panel = useRef<HTMLDialogElement>(null),
    mobile = useSyncExternalStore(
      subscribe,
      () => window.matchMedia(mobileQuery).matches,
      () => false,
    ),
    [open, setOpen] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const timer = setTimeout(
      () => {
        router.replace('/sign-in?reason=expired');
        router.refresh();
      },
      Math.max(0, new Date(me.expiresAt).getTime() - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [me.expiresAt, router]);
  useEffect(() => {
    const query = window.matchMedia(mobileQuery);
    const closeOnDesktop = () => {
      if (!query.matches) {
        panel.current?.close();
        setOpen(false);
      }
    };
    query.addEventListener('change', closeOnDesktop);
    return () => query.removeEventListener('change', closeOnDesktop);
  }, []);
  const { daily, more } = workspaceLinks(me);
  const locked = me.needsMfa;
  const moreIsCurrent = more.some(({ href }) => isCurrentRoute(pathname, href));
  const renderLink = ({ href, label }: { href: string; label: string }) => (
    <Link
      key={href}
      href={href}
      aria-current={isCurrentRoute(pathname, href) ? 'page' : undefined}
      onClick={() => panel.current?.close()}
    >
      <WorkspaceIcon href={href} />
      <span>{label}</span>
    </Link>
  );
  const content = (
    <>
      <div className="workspace-person">
        <strong>{me.displayName}</strong>
        <span>{me.roles.join(' · ')}</span>
      </div>
      <nav aria-label="ERP account navigation">
        <div className="navigation-group navigation-single">
          {locked
            ? more.map(renderLink)
            : [{ href: '/dashboard', label: 'Home' }, ...daily].map(renderLink)}
        </div>
        {!locked && (
          <details
            key={pathname}
            className="navigation-group navigation-disclosure"
            open={moreIsCurrent || undefined}
            data-current={moreIsCurrent || undefined}
          >
            <summary>
              <span>More</span>
              {moreIsCurrent && <span className="visually-hidden">Contains current page</span>}
              <svg
                className="navigation-chevron"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="m9 5 7 7-7 7" />
              </svg>
            </summary>
            <div className="navigation-group-panel">{more.map(renderLink)}</div>
          </details>
        )}
      </nav>
      <div className="workspace-account-actions">
        {!locked && me.actions.includes('notification.manage') && (
          <NotificationBell csrf={me.csrf} />
        )}
        <button
          type="button"
          className="secondary"
          disabled={!hydrated || busy}
          onClick={async () => {
            setBusy(true);
            setError('');
            try {
              await domainApi('identity', 'logout', {}, me.csrf);
              router.replace('/sign-in');
              router.refresh();
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Sign out failed.');
              setBusy(false);
            }
          }}
        >
          {busy ? 'Signing out…' : 'Sign out'}
        </button>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </div>
    </>
  );
  return (
    <aside className="workspace-sidebar no-print" aria-label="Workspace navigation">
      <button
        ref={trigger}
        type="button"
        className="workspace-menu-toggle"
        disabled={!hydrated || !mobile}
        aria-expanded={open}
        aria-controls={id}
        aria-haspopup="dialog"
        onClick={() => {
          const dialog = panel.current;
          if (!dialog || dialog.open) return;
          dialog.showModal();
          setOpen(true);
        }}
      >
        <WorkspaceIcon href="menu" />
        <span>Open workspace menu</span>
      </button>
      {mobile ? (
        <dialog
          ref={panel}
          id={id}
          className="workspace-menu workspace-drawer"
          aria-labelledby={`${id}-title`}
          onKeyDown={(event) => {
            if (event.key !== 'Tab') return;
            const controls = Array.from(
              event.currentTarget.querySelectorAll<HTMLElement>(
                'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
              ),
            ).filter((element) => element.getClientRects().length > 0);
            const first = controls[0],
              last = controls[controls.length - 1];
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last?.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first?.focus();
            }
          }}
          onClose={() => {
            setOpen(false);
            if (trigger.current?.isConnected) trigger.current.focus();
          }}
        >
          <div className="workspace-drawer-heading">
            <h2 id={`${id}-title`}>Workspace navigation</h2>
            <button
              type="button"
              className="secondary"
              aria-label="Close workspace menu"
              autoFocus
              onClick={() => panel.current?.close()}
            >
              <WorkspaceIcon href="close" />
            </button>
          </div>
          <div className="workspace-drawer-content">{content}</div>
        </dialog>
      ) : (
        <div id={id} className="workspace-menu">
          {content}
        </div>
      )}
    </aside>
  );
}
