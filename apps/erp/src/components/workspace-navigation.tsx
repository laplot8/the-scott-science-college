'use client';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import type { sessionView } from '@/server/identity/auth';
import { NotificationBell } from './notification-bell';
import { domainApi, useHydrated } from './domain-forms';
import { WorkspaceIcon } from './workspace-icon';
import { isCurrentRoute, organizeNavigation } from './navigation-groups';
import { academicReadActions } from './academic-workspace-frame';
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
    [expandedChoice, setExpandedChoice] = useState<{ pathname: string; id: string | null } | null>(
      null,
    ),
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
  const principal = me.roles.includes('Principal');
  const has = (...actions: Me['actions'][number][]) => actions.some((a) => me.actions.includes(a)),
    groups = [
      {
        label: 'Workspace',
        links: [
          ['/dashboard', 'Workspace', true],
          ['/assistant', 'Private assistant', !principal && !me.needsMfa],
          ['/reports', 'Reports & PTM', has('report.read')],
        ],
      },
      {
        label: 'Academic work',
        links: [
          [
            '/registry',
            'Academic registry',
            has('profile.read', 'registry.manage', 'registry.roster'),
          ],
          ['/academics', 'Academic overview', has(...academicReadActions)],
          ['/timetable', 'Class timetable', has('schedule.read')],
          ['/attendance', 'Attendance & leave', has('attendance.read')],
          ['/learning', 'Diary & homework', has('learning.read', 'learning.monitor')],
          ['/assessments', 'Assessments & results', has('assessment.read', 'assessment.monitor')],
        ],
      },
      {
        label: 'Office & communication',
        links: [
          ['/communications', 'Private communications', has('notice.read')],
          ['/fees', 'Fees & receipts', !principal && has('fees.read')],
          [
            '/payroll',
            has('payroll.office', 'finance.summary') ? 'Salary & Khata' : 'Salary & payslips',
            !principal && has('payroll.office', 'payroll.read'),
          ],
        ],
      },
      {
        label: 'Account',
        links: [
          ['/account', 'Account & security', true],
          ['/accounts', 'Manage demo accounts', has('identity.manage')],
        ],
      },
    ] as const;
  const menuGroups = organizeNavigation(
    groups.flatMap((g) => g.links.filter((l) => l[2]).map(([href, label]) => ({ href, label }))),
    has('registry.manage', 'registry.roster'),
  );
  const activeGroup = menuGroups.find((g) => g.links.some((l) => isCurrentRoute(pathname, l.href)));
  const expanded =
    expandedChoice?.pathname === pathname ? expandedChoice.id : (activeGroup?.id ?? null);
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
        <span className="eyebrow">SCOTT COLLEGE WORKSPACE</span>
        <strong>{me.displayName}</strong>
        <span>{me.roles.join(' · ')}</span>
      </div>
      <nav aria-label="ERP account navigation">
        {menuGroups.map((g) =>
          g.links.length === 1 ? (
            <div className="navigation-group navigation-single" key={g.id}>
              {renderLink(g.links[0])}
            </div>
          ) : (
            <details
              className="navigation-group navigation-disclosure"
              key={g.id}
              open={expanded === g.id}
              data-current={activeGroup?.id === g.id ? 'true' : undefined}
              onToggle={(event) => {
                if (event.currentTarget.open !== (expanded === g.id))
                  setExpandedChoice({ pathname, id: event.currentTarget.open ? g.id : null });
              }}
            >
              <summary
                aria-expanded={hydrated ? expanded === g.id : undefined}
                aria-controls={`${id}-${g.id}`}
              >
                <WorkspaceIcon href={g.links[0].href} />
                <span>{g.label}</span>
                {activeGroup?.id === g.id && (
                  <span className="visually-hidden">Contains current page</span>
                )}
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
              <div className="navigation-group-panel" id={`${id}-${g.id}`}>
                {g.links.map(renderLink)}
              </div>
            </details>
          ),
        )}
      </nav>
      <div className="workspace-account-actions">
        {!me.needsMfa && has('notification.manage') && <NotificationBell csrf={me.csrf} />}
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
        <p className="sidebar-note">
          Private access · Asia/Karachi
          <br />
          Synthetic records only
        </p>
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
