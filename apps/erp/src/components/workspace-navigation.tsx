'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import type { sessionView } from '@/server/identity/auth';
import { NotificationBell } from './notification-bell';
import { domainApi, useHydrated } from './domain-forms';
type Me = Awaited<ReturnType<typeof sessionView>>;
export function SessionNavigation({ me }: { me: Me }) {
  const hydrated = useHydrated(),
    router = useRouter(),
    pathname = usePathname(),
    id = useId(),
    trigger = useRef<HTMLButtonElement>(null),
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
  const has = (...actions: Me['actions'][number][]) => actions.some((a) => me.actions.includes(a)),
    groups = [
      {
        label: 'Workspace',
        links: [
          ['/dashboard', 'Workspace', true],
          ['/assistant', 'Private assistant', !me.needsMfa],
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
          ['/fees', 'Fees & receipts', has('fees.read')],
          ['/payroll', 'Salary & Khata', has('payroll.office', 'payroll.read')],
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
  return (
    <aside
      className="workspace-sidebar no-print"
      aria-label="Workspace navigation"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="workspace-menu-toggle"
        disabled={!hydrated}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
      >
        <span aria-hidden="true">☰</span> {open ? 'Close workspace menu' : 'Open workspace menu'}
      </button>
      <div id={id} className={`workspace-menu${open ? ' is-open' : ''}`}>
        <div className="workspace-person">
          <span className="eyebrow">SIGNED IN</span>
          <strong>{me.displayName}</strong>
          <span>{me.roles.join(' · ')}</span>
        </div>
        <nav aria-label="ERP account navigation">
          {groups.map(
            (g) =>
              g.links.some((l) => l[2]) && (
                <div className="navigation-group" key={g.label}>
                  <p className="navigation-label">{g.label}</p>
                  {g.links
                    .filter((l) => l[2])
                    .map(([href, label]) => (
                      <Link
                        key={href}
                        href={href}
                        aria-current={
                          pathname === href ||
                          (href === '/assistant' && pathname.startsWith('/assistant/'))
                            ? 'page'
                            : undefined
                        }
                        onClick={() => setOpen(false)}
                      >
                        <span className="navigation-marker" aria-hidden="true" />
                        {label}
                      </Link>
                    ))}
                </div>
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
      </div>
    </aside>
  );
}
