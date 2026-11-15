'use client';

import { useEffect, useRef, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { categories, states } from '@/server/communications/schema';
import { useDomainView } from './use-domain-view';
import { Field, Feedback, Save, safeForm, useDomainAction } from './domain-forms';
import { OfficeEmpty, OfficeViews } from './office-presentation';
import { RegistryDrawer } from './registry-directory';
import { NotificationsWorkspace } from './notification-bell';
import {
  CommunicationSettings,
  NoticeCard,
  NoticeForm,
  TicketCard,
  noticeState,
  ticketState,
  type CommunicationView,
} from './communication-records';

const noticeStates = ['Draft', 'In review', 'Scheduled', 'Active', 'Ended', 'Archived'];
const supportActions = ['ticket.create', 'ticket.read', 'ticket.handle', 'ticket.triage'];
const payrollReporterRoles = ['Teacher', 'Staff', 'Clerk', 'Principal'];

export function CommunicationWorkspace({
  csrf,
  actions,
  userId,
  roles,
}: {
  csrf: string;
  actions: string[];
  userId: string;
  roles: string[];
}) {
  const search = useSearchParams(),
    router = useRouter();
  const record = search.get('record') ?? '';
  const view = useDomainView<CommunicationView>(
    'communications',
    `view?ticketPage=${encodeURIComponent(search.get('ticketPage') ?? '1')}${record ? '&record=' + encodeURIComponent(record) : ''}`,
  );
  const action = useDomainAction('communications', csrf);
  const [noticeFilter, setNoticeFilter] = useState('');
  const [category, setCategory] = useState('');
  const [ticketFilter, setTicketFilter] = useState('');
  const [compose, setCompose] = useState<'notice' | 'ticket' | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const handledRecord = useRef('');
  const d = view.data;
  const busy = action.busy || view.loading;
  const manager = actions.includes('notice.manage');
  const author = manager || actions.includes('notice.write');
  const canOpenTicket = actions.includes('ticket.create');
  const availableCategories = categories.filter(
    (item) => item !== 'Payroll' || roles.some((role) => payrollReporterRoles.includes(role)),
  );
  const areas = [
    { id: 'notices', label: 'Notices', icon: '/communications' },
    ...(actions.includes('notification.manage')
      ? [{ id: 'notifications', label: 'Notifications', icon: '/attendance' }]
      : []),
    ...(actions.some((item) => supportActions.includes(item)) || d?.tickets.length
      ? [{ id: 'support', label: 'Support', icon: '/assistant' }]
      : []),
    ...(actions.includes('ticket.configure') || actions.includes('communication.dispatch')
      ? [{ id: 'settings', label: 'Settings & delivery', icon: '/account' }]
      : []),
  ];
  const focusedNotice = record ? d?.notices.find((notice) => notice._id === record) : undefined;
  const focusedTicket = record ? d?.tickets.find((ticket) => ticket._id === record) : undefined;
  const requested = focusedTicket ? 'support' : focusedNotice ? 'notices' : search.get('view');
  const current = areas.find(({ id }) => id === requested)?.id ?? 'notices';

  useEffect(() => {
    if (!record) {
      handledRecord.current = '';
      return;
    }
    if (view.loading || handledRecord.current === record) return;
    const panel = document.querySelector<HTMLDetailsElement>(
      `#${CSS.escape(`${focusedTicket ? 'ticket' : 'notice'}-${record}`)} > .office-record-details`,
    );
    if (panel) {
      handledRecord.current = record;
      panel.open = true;
      panel.querySelector('summary')?.focus();
    }
  }, [record, focusedNotice, focusedTicket, view.loading]);

  function href(id: string, page?: number) {
    const q = new URLSearchParams({ view: id });
    if (page && page > 1) q.set('ticketPage', String(page));
    return `/communications?${q}`;
  }
  async function run(
    path: string,
    input: unknown,
    message = 'Private record saved with audit history.',
  ) {
    const result = await action.run(path, input, 'POST', message);
    if (result) {
      view.reload();
      window.dispatchEvent(new Event('erp-notifications-updated'));
    }
    return result;
  }
  function openComposer(type: 'notice' | 'ticket') {
    action.setError('');
    setCompose(type);
  }

  const notices =
    d?.notices.filter(
      (notice) =>
        notice === focusedNotice || !noticeFilter || noticeState(notice, d.today) === noticeFilter,
    ) ?? [];
  const tickets =
    d?.tickets.filter(
      (ticket) =>
        ticket === focusedTicket ||
        ((!category || ticket.category === category) &&
          (!ticketFilter || ticket.state === ticketFilter)),
    ) ?? [];
  const ticketCategories = categories.filter(
    (item) =>
      availableCategories.includes(item) || d?.tickets.some((ticket) => ticket.category === item),
  );
  const recordActions = { run, busy, csrf, userId, reload: view.reload };
  return (
    <div className="office-premium">
      {areas.length > 1 && (
        <OfficeViews
          label="Communication views"
          views={areas}
          current={current}
          href={(id) => href(id, id === 'support' ? d?.ticketPage : undefined)}
        />
      )}
      {current === 'notifications' ? (
        <NotificationsWorkspace csrf={csrf} />
      ) : (
        <>
          <Feedback error={action.error || view.error} message={action.message} />
          {view.loading && !d && <p role="status">Loading communications…</p>}
          {!d && view.error && (
            <section className="office-panel">
              <div className="office-actions">
                {record && (
                  <Link className="office-link" href={href('notices')}>
                    Back to notices
                  </Link>
                )}
                <button type="button" className="secondary" onClick={view.reload}>
                  Reload communications
                </button>
              </div>
            </section>
          )}
          {d && current === 'notices' && (
            <section className="office-panel" aria-labelledby="office-notices-title">
              <div className="office-heading">
                <div>
                  <p className="office-kicker">College updates</p>
                  <h2 id="office-notices-title">Notices</h2>
                </div>
                <div className="office-actions">
                  {author && (
                    <button type="button" disabled={busy} onClick={() => openComposer('notice')}>
                      New notice
                    </button>
                  )}
                  <button type="button" className="secondary" disabled={busy} onClick={view.reload}>
                    Refresh notices
                  </button>
                </div>
              </div>
              {d.notices.length > 0 && (
                <div className="office-filters">
                  <Field name="notice-state" label="Notice status">
                    <select value={noticeFilter} onChange={(e) => setNoticeFilter(e.target.value)}>
                      <option value="">All notices</option>
                      {noticeStates
                        .filter((state) => d.notices.some((n) => noticeState(n, d.today) === state))
                        .map((state) => (
                          <option key={state}>{state}</option>
                        ))}
                    </select>
                  </Field>
                </div>
              )}
              <div className="office-list">
                {notices.length ? (
                  notices.map((notice) => (
                    <NoticeCard key={notice._id} n={notice} d={d} {...recordActions} />
                  ))
                ) : (
                  <OfficeEmpty
                    icon="/communications"
                    title={noticeFilter ? 'No notices with this status' : 'No notices to show'}
                  >
                    {author
                      ? 'Create a draft or check back for a notice awaiting review.'
                      : 'Published notices for your account will appear here.'}
                  </OfficeEmpty>
                )}
              </div>
            </section>
          )}
          {d && current === 'support' && (
            <section className="office-panel" aria-labelledby="office-support-title">
              <div className="office-heading">
                <div>
                  <p className="office-kicker">Private cases</p>
                  <h2 id="office-support-title">Support tickets</h2>
                </div>
                <div className="office-actions">
                  {canOpenTicket && (
                    <button type="button" disabled={busy} onClick={() => openComposer('ticket')}>
                      New ticket
                    </button>
                  )}
                  <button type="button" className="secondary" disabled={busy} onClick={view.reload}>
                    Refresh tickets
                  </button>
                </div>
              </div>
              {d.tickets.length > 0 && (
                <div className="office-filters">
                  <Field name="ticket-category" label="Category on this page">
                    <select value={category} onChange={(e) => setCategory(e.target.value)}>
                      <option value="">All categories</option>
                      {ticketCategories.map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                    </select>
                  </Field>
                  <Field name="ticket-state" label="Status on this page">
                    <select value={ticketFilter} onChange={(e) => setTicketFilter(e.target.value)}>
                      <option value="">All statuses</option>
                      {states.map((item) => (
                        <option key={item} value={item}>
                          {ticketState(item)}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              )}
              <div className="office-list">
                {tickets.length ? (
                  tickets.map((ticket) => (
                    <TicketCard
                      key={ticket._id}
                      t={ticket}
                      d={d}
                      actions={actions}
                      {...recordActions}
                    />
                  ))
                ) : (
                  <OfficeEmpty
                    icon="/assistant"
                    title={
                      category || ticketFilter
                        ? 'No matching tickets on this page'
                        : 'No support tickets to show'
                    }
                  >
                    {canOpenTicket && !category && !ticketFilter
                      ? 'Open a ticket to ask for help.'
                      : undefined}
                  </OfficeEmpty>
                )}
              </div>
              {(d.ticketPage > 1 || d.ticketHasNext) && (
                <div className="office-actions">
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy || d.ticketPage <= 1}
                    onClick={() =>
                      router.push(href('support', d.ticketPage - 1), { scroll: false })
                    }
                  >
                    Previous cases
                  </button>
                  <p className="office-meta">
                    Page {d.ticketPage} · {d.ticketTotal} accessible tickets
                  </p>
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy || !d.ticketHasNext}
                    onClick={() =>
                      router.push(href('support', d.ticketPage + 1), { scroll: false })
                    }
                  >
                    Next cases
                  </button>
                </div>
              )}
            </section>
          )}
          {d && current === 'settings' && (
            <CommunicationSettings d={d} actions={actions} busy={busy} run={run} />
          )}
          {d && compose && (
            <RegistryDrawer
              dialog={dialog}
              title={compose === 'notice' ? 'New notice' : 'New support ticket'}
              busy={action.busy}
              onClose={() => setCompose(null)}
            >
              <Feedback error={action.error || view.error} message="" />
              {compose === 'notice' ? (
                <NoticeForm
                  d={d}
                  manager={manager}
                  busy={busy}
                  run={run}
                  saved={() => {
                    setNoticeFilter('');
                    setCompose(null);
                    dialog.current?.close();
                  }}
                />
              ) : (
                <form
                  className="office-form"
                  {...safeForm}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = new FormData(e.currentTarget);
                    if (
                      await run(
                        'tickets',
                        {
                          category: form.get('category'),
                          title: form.get('title'),
                          body: form.get('body'),
                        },
                        'Private support case recorded.',
                      )
                    ) {
                      setCategory('');
                      setTicketFilter('');
                      setCompose(null);
                      dialog.current?.close();
                      if (d.ticketPage > 1) router.push(href('support'));
                    }
                  }}
                >
                  <p>
                    Academic and Payroll details are private. In this demo, start the details with
                    “Synthetic ”.
                  </p>
                  <Field name="category" label="Problem category">
                    <select name="category">
                      {availableCategories.map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                    </select>
                  </Field>
                  <Field name="title" label="Ticket title" required />
                  <Field name="body" label="Ticket details">
                    <textarea name="body" required maxLength={6000} />
                  </Field>
                  <Save busy={busy}>Create private support ticket</Save>
                </form>
              )}
            </RegistryDrawer>
          )}
        </>
      )}
    </div>
  );
}
