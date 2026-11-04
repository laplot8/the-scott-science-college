'use client';
import { useEffect, useState, Fragment } from 'react';
import { staffSelfService, staffInstant } from './staff-presentation';
import { useSearchParams, useRouter } from 'next/navigation';
import type { communicationView } from '@/server/communications/service';
import { roleNames } from '@/server/identity/types';
import { categories, transitions } from '@/server/communications/schema';
import { useDomainView } from './use-domain-view';
import { Field, Feedback, Save, safeForm, useDomainAction } from './domain-forms';
import { PrivateAttachments } from './private-attachments';
type View = Awaited<ReturnType<typeof communicationView>>;
type Run = (path: string, input: unknown, message?: string) => Promise<unknown>;
const values = (f: HTMLFormElement) => Object.fromEntries(new FormData(f));
export function CommunicationWorkspace({
  csrf,
  actions,
  userId,
  staffPresentation = false,
}: {
  csrf: string;
  actions: string[];
  userId: string;
  staffPresentation?: boolean;
}) {
  const search = useSearchParams(),
    router = useRouter(),
    focus = search.get('record') ?? '',
    view = useDomainView<View>(
      'communications',
      `view?ticketPage=${encodeURIComponent(search.get('ticketPage') ?? '1')}${focus ? '&record=' + encodeURIComponent(focus) : ''}`,
    ),
    action = useDomainAction('communications', csrf),
    d = view.data,
    busy = action.busy || view.loading;
  useEffect(() => {
    if (focus && d)
      (
        document.getElementById(`notice-${focus}`) ?? document.getElementById(`ticket-${focus}`)
      )?.scrollIntoView();
  }, [focus, d]);
  async function run(
    path: string,
    input: unknown,
    message = 'Private record saved with audit history.',
  ) {
    const r = await action.run(path, input, 'POST', message);
    if (r) {
      view.reload();
      window.dispatchEvent(new Event('erp-notifications-updated'));
    }
    return r;
  }
  if (!d)
    return (
      <>
        <Feedback error={view.error} message="" />
        {view.loading ? (
          <p role="status">Loading authorized private communications…</p>
        ) : (
          <button onClick={view.reload}>Retry private communications</button>
        )}
      </>
    );
  const staffView = staffPresentation && staffSelfService(actions, 'messages');
  const Frame = staffView ? 'div' : Fragment;
  const manager = actions.includes('notice.manage'),
    author = manager || actions.includes('notice.write');
  return (
    <Frame {...(staffView ? { className: 'staff-experience staff-messages' } : {})}>
      <Feedback error={action.error || view.error} message={action.message} />
      <button disabled={busy} onClick={view.reload}>
        Refresh private communications
      </button>
      <p>
        Private ERP audiences only. All records are synthetic local demonstrations. Internal
        notifications are persisted; email and WhatsApp remain BlockedConfiguration.
        Academic/payroll cases require explicitly designated handlers.
      </p>
      {author && <NoticeForm d={d} manager={manager} busy={busy} run={run} />}
      <section>
        <h2>Private notices</h2>
        {!d.notices.length && <p>No currently authorized notices or reviews.</p>}
        {d.notices.map((n) => (
          <article
            className="learning-item"
            id={`notice-${n._id}`}
            key={n._id}
            aria-label={n.title}
          >
            <h3>{n.title}</h3>
            <p>
              {n.state} · {n.start} through {n.end} (end exclusive) · revision {n.version}
            </p>
            {staffView && n.publishedAt && (
              <p>
                Published <time dateTime={n.publishedAt}>{staffInstant(n.publishedAt)}</time> ·
                Asia/Karachi
              </p>
            )}
            <p className="preserve-lines">{n.body}</p>
            {n.recipientCount !== undefined && (n.canTransition || n.canReview) && (
              <p>{n.recipientCount} verified publication recipients; live access is rechecked.</p>
            )}
            {n.canEdit && (
              <details>
                <summary>Edit notice draft</summary>
                <form
                  {...safeForm}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = values(e.currentTarget);
                    await run(`notices/${n._id}`, {
                      version: n.version,
                      title: f.title,
                      body: f.body,
                      start: f.start,
                      end: f.end,
                      audience: n.audience,
                      reason: f.reason,
                    });
                  }}
                >
                  <Field
                    name="title"
                    label={`Revised notice title ${n.title}`}
                    required
                    defaultValue={n.title}
                  />
                  <Field name="body" label={`Revised notice body ${n.title}`}>
                    <textarea name="body" required defaultValue={n.body} maxLength={6000} />
                  </Field>
                  <Field
                    name="start"
                    label={`Revised notice start ${n.title}`}
                    type="date"
                    required
                    defaultValue={n.start}
                  />
                  <Field
                    name="end"
                    label={`Revised notice end ${n.title}`}
                    type="date"
                    required
                    defaultValue={n.end}
                  />
                  <Field name="reason" label={`Notice revision reason ${n.title}`} required />
                  <Save busy={busy}>Save notice revision</Save>
                </form>
              </details>
            )}
            <PrivateAttachments
              area="communications"
              uploadPath={`uploads/Notice/${n._id}`}
              files={n.files.map((f) => ({ ...f, canChange: f.ownerId === userId }))}
              editable={n.canEdit}
              csrf={csrf}
              reload={view.reload}
              visibility
            />
            {n.canTransition && (
              <form
                {...safeForm}
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = values(e.currentTarget);
                  await run(
                    `notices/${n._id}/${f.next}`,
                    { version: n.version, reason: f.reason },
                    'Notice transition saved; publication requires independent review.',
                  );
                }}
              >
                <Field name="next" label={`Notice transition ${n.title}`}>
                  <select name="next">
                    {n.state === 'Draft' && (
                      <option value="submit">Submit for independent review</option>
                    )}
                    <option value="archive">Archive and withdraw audience access</option>
                  </select>
                </Field>
                <Field name="reason" label={`Notice transition reason ${n.title}`} required />
                <Save busy={busy}>Apply notice transition</Save>
              </form>
            )}
            {n.canReview && (
              <form
                {...safeForm}
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = values(e.currentTarget);
                  await run(
                    `notices/${n._id}/review`,
                    { version: n.version, decision: f.decision, reason: f.reason },
                    'Notice independently reviewed. Internal delivery job queued only on publication.',
                  );
                }}
              >
                <Field name="decision" label={`Notice review decision ${n.title}`}>
                  <select name="decision">
                    <option>Return</option>
                    <option>Publish</option>
                  </select>
                </Field>
                <Field name="reason" label={`Notice review reason ${n.title}`} required />
                <Save busy={busy}>Record notice review</Save>
              </form>
            )}
          </article>
        ))}
      </section>
      {(!staffView || actions.includes('ticket.create')) && (
        <section>
          <h2>Report a private problem</h2>
          <p>
            General/Technical cases are visible to authorized office triage. Use Academic or Payroll
            for sensitive details; only you and designated assigned handlers can open them. Students
            cannot submit payroll cases. This form does not connect to public guest reporting.
          </p>
          <form
            {...safeForm}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = values(e.currentTarget);
              await run(
                'tickets',
                { category: f.category, title: f.title, body: f.body },
                'Private support case recorded. Check its reference and routing state below.',
              );
            }}
          >
            <Field name="category" label="Problem category">
              <select name="category">
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field name="title" label="Synthetic problem title" required />
            <Field name="body" label="Synthetic problem details">
              <textarea name="body" required maxLength={6000} />
            </Field>
            <Save busy={busy}>Create private support ticket</Save>
          </form>
        </section>
      )}
      <section>
        <h2>Permitted ticket tracking and triage</h2>
        <p>
          {d.ticketTotal} authorized cases · page {d.ticketPage}. A directly linked case can also
          appear below.
        </p>
        <div className="actions">
          <button
            disabled={busy || d.ticketPage <= 1}
            onClick={() =>
              router.replace(`/communications?ticketPage=${d.ticketPage - 1}`, { scroll: false })
            }
          >
            Previous cases
          </button>
          <button
            disabled={busy || !d.ticketHasNext}
            onClick={() =>
              router.replace(`/communications?ticketPage=${d.ticketPage + 1}`, { scroll: false })
            }
          >
            Next cases
          </button>
        </div>
        {!d.tickets.length && <p>No permitted support tickets.</p>}
        {d.tickets.map((t) => (
          <article
            className="learning-item"
            id={`ticket-${t._id}`}
            key={t._id}
            aria-label={t.reference}
          >
            <h3>
              {t.reference} · {t.title}
            </h3>
            <p>
              {t.category} · {t.state === 'InProgress' ? 'In Progress' : t.state} · {t.routing} ·
              revision {t.version}
            </p>
            {staffView && (
              <p>
                Opened <time dateTime={t.createdAt}>{staffInstant(t.createdAt)}</time> · updated{' '}
                <time dateTime={t.updatedAt}>{staffInstant(t.updatedAt)}</time> · Asia/Karachi
              </p>
            )}
            <p className="preserve-lines">{t.body}</p>
            {t.routing === 'PolicyPending' && (
              <p>
                No authorized synthetic handler is configured. Private case stays blocked for
                routing; generic office oversight does not open it.
              </p>
            )}
            {t.canTriage && t.state !== 'Closed' && (
              <form
                {...safeForm}
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = values(e.currentTarget);
                  await run(`tickets/${t._id}/triage`, {
                    version: t.version,
                    assigneeId: f.assigneeId,
                    reason: f.reason,
                  });
                }}
              >
                <Field name="assigneeId" label={`Assigned handler ${t.reference}`}>
                  <select name="assigneeId" required>
                    <option value="">Choose an explicitly authorized handler</option>
                    {d.handlers.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} · {h.id.slice(0, 8)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field name="reason" label={`Triage reason ${t.reference}`} required />
                <Save busy={busy}>Assign private support handler</Save>
              </form>
            )}
            {t.reporter && ['Academic', 'Payroll'].includes(t.category) && t.state !== 'Closed' && (
              <ReasonForm
                label="Request designated routing"
                reasonLabel={`Routing reason ${t.reference}`}
                busy={busy}
                run={(reason) => run(`tickets/${t._id}/route`, { version: t.version, reason })}
              />
            )}
            <h4>Permitted thread updates</h4>
            {!t.messages.length && <p>No visible thread updates.</p>}
            <ol>
              {t.messages.map((m) => (
                <li key={m.id}>
                  <strong>
                    {m.author} ·{' '}
                    {m.visibility === 'Public'
                      ? 'Reporter and assigned handlers'
                      : 'Assigned handlers only'}
                  </strong>
                  {staffView && (
                    <p>
                      <time dateTime={m.createdAt}>{staffInstant(m.createdAt)}</time> · Asia/Karachi
                    </p>
                  )}
                  <p className="preserve-lines">{m.text}</p>
                </li>
              ))}
            </ol>
            {t.participant &&
              t.state !== 'Closed' &&
              (!staffView || actions.includes('ticket.reply')) && (
                <form
                  {...safeForm}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = values(e.currentTarget);
                    await run(
                      `tickets/${t._id}/reply`,
                      { version: t.version, text: f.text, visibility: f.visibility },
                      'Thread update saved with participant visibility.',
                    );
                  }}
                >
                  <Field name="text" label={`Synthetic ticket update ${t.reference}`}>
                    <textarea name="text" required maxLength={6000} />
                  </Field>
                  <Field name="visibility" label={`Thread visibility ${t.reference}`}>
                    <select name="visibility">
                      <option value="Public">Reporter and assigned handlers</option>
                      {t.handler && <option value="Internal">Assigned handlers only</option>}
                    </select>
                  </Field>
                  <Save busy={busy}>Append private ticket update</Save>
                </form>
              )}
            {t.participant && (
              <PrivateAttachments
                area="communications"
                uploadPath={`uploads/Ticket/${t._id}`}
                files={t.files.map((f) => ({ ...f, canChange: f.ownerId === userId }))}
                editable={t.state !== 'Closed'}
                csrf={csrf}
                reload={view.reload}
                visibility
                internal={t.handler}
              />
            )}
            {((t.handler && transitions[t.state].length > 0) ||
              (t.reporter && t.state === 'Resolved')) && (
              <form
                {...safeForm}
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = values(e.currentTarget);
                  await run(`tickets/${t._id}/state`, {
                    version: t.version,
                    state: f.state,
                    reason: f.reason,
                  });
                }}
              >
                <Field name="state" label={`Next ticket state ${t.reference}`}>
                  <select name="state">
                    {(t.handler ? transitions[t.state] : ['InProgress', 'Closed']).map((s) => (
                      <option key={s} value={s}>
                        {s === 'InProgress' ? 'In Progress' : s}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field name="reason" label={`Ticket state reason ${t.reference}`} required />
                <Save busy={busy}>Apply ticket state</Save>
              </form>
            )}
          </article>
        ))}
      </section>
      {actions.includes('ticket.configure') && (
        <section>
          <h2>Synthetic sensitive-case handlers</h2>
          <p>
            These explicit local bindings are not institutional delegation. Existing private cases
            are not disclosed automatically: their reporters must request routing after
            configuration.
          </p>
          <form
            {...safeForm}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = values(e.currentTarget);
              await run('handlers', {
                category: f.category,
                userId: f.userId,
                syntheticOnly: true,
                reason: f.reason,
              });
            }}
          >
            <Field name="category" label="Sensitive handler category">
              <select name="category">
                <option>Academic</option>
                <option>Payroll</option>
              </select>
            </Field>
            <Field name="userId" label="Sensitive handler account">
              <select name="userId" required>
                <option value="">Choose authorized handler</option>
                {d.handlers.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} · {h.id.slice(0, 8)}
                  </option>
                ))}
              </select>
            </Field>
            <Field name="reason" label="Handler binding reason" required />
            <Save busy={busy}>Bind synthetic sensitive handler</Save>
          </form>
          <ul>
            {d.bindings.map((b) => (
              <li key={b.id}>
                {b.category} ·{' '}
                {d.handlers.find((h) => h.id === b.userId)?.name ?? 'Unavailable handler'}
                <ReasonForm
                  label="Revoke handler binding"
                  reasonLabel={`Binding revocation reason ${b.id}`}
                  busy={busy}
                  run={(reason) => run(`handlers/${b.id}/revoke`, { version: b.version, reason })}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      {actions.includes('communication.dispatch') && (
        <section>
          <h2>Internal delivery jobs</h2>
          <p>
            The local worker persists in-app notifications. Failed jobs require explicit retry, up
            to10 attempts. Future-window notices defer until their local start date. Email and
            WhatsApp are never sent.
          </p>
          {!d.jobs.length && <p>No recorded communication jobs.</p>}
          <ul>
            {d.jobs.map((j) => (
              <li key={j.id}>
                <strong>
                  {j.kind} · {j.state}
                </strong>
                <p>
                  Attempts {j.attempt} · internal records {j.delivered} · skipped {j.skipped}
                  {j.lastErrorCode ? ` · ${j.lastErrorCode}` : ''}. Email: {j.external.email};
                  WhatsApp: {j.external.whatsapp}.
                </p>
                {!['Completed', 'Cancelled'].includes(j.state) && (
                  <button
                    disabled={busy}
                    onClick={() =>
                      run(
                        `jobs/${j.id}/retry`,
                        {},
                        'Internal delivery result recorded; external channels remain blocked.',
                      )
                    }
                  >
                    Retry internal delivery
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </Frame>
  );
}
function ReasonForm({
  label,
  reasonLabel,
  busy,
  run,
}: {
  label: string;
  reasonLabel: string;
  busy: boolean;
  run: (reason: string) => Promise<unknown>;
}) {
  return (
    <form
      {...safeForm}
      onSubmit={async (e) => {
        e.preventDefault();
        await run(String(values(e.currentTarget).reason));
      }}
    >
      <Field name="reason" label={reasonLabel} required />
      <Save busy={busy}>{label}</Save>
    </form>
  );
}
function NoticeForm({
  d,
  manager,
  busy,
  run,
}: {
  d: View;
  manager: boolean;
  busy: boolean;
  run: Run;
}) {
  const [kind, setKind] = useState('Section');
  return (
    <section>
      <h2>Create a private notice</h2>
      <p>
        Teacher targets require an exact current section/subject assignment. Review/publication is
        independent. Recipient snapshot and current access are both enforced.
      </p>
      <form
        {...safeForm}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget),
            f = Object.fromEntries(form),
            assignment = d.assignments.find((a) => a.id === f.assignmentId),
            roles = roleNames.filter((r) => form.get(`role-${r}`) === 'on');
          const audience = {
            kind: f.kind,
            ...(f.kind === 'School'
              ? {}
              : {
                  referenceId:
                    !manager && f.kind === 'Section'
                      ? assignment?.sectionId
                      : !manager && f.kind === 'Subject'
                        ? assignment?.subjectId
                        : f.referenceId,
                }),
            ...(f.kind === 'Subject' && (manager ? !!f.sectionId : true)
              ? { sectionId: manager ? f.sectionId : assignment?.sectionId }
              : {}),
            ...(!manager ? { assignmentId: f.assignmentId } : {}),
            roles,
          };
          await run(
            'notices',
            {
              title: f.title,
              body: f.body,
              start: f.start,
              end: f.end,
              audience,
              reason: f.reason,
            },
            'Private notice Draft saved; no notification is emitted.',
          );
        }}
      >
        <Field name="title" label="Synthetic notice title" required />
        <Field name="body" label="Synthetic notice body">
          <textarea name="body" required maxLength={6000} />
        </Field>
        <Field name="start" label="Notice start date" type="date" required defaultValue={d.today} />
        <Field name="end" label="Notice end date (exclusive)" type="date" required />
        <Field name="kind" label="Notice audience type">
          <select name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
            {(manager
              ? ['School', 'Grade', 'Section', 'Subject', 'Individual']
              : ['Section', 'Subject', 'Individual']
            ).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </Field>
        {!manager && (
          <Field name="assignmentId" label="Notice teaching assignment">
            <select name="assignmentId" required>
              <option value="">Choose your verified assignment</option>
              {d.assignments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </Field>
        )}
        {manager && kind !== 'School' && kind !== 'Individual' && (
          <Field name="referenceId" label="Notice audience reference">
            <select name="referenceId" required>
              <option value="">Choose a verified reference</option>
              {d.references
                .filter((r) => r.kind === (kind === 'Section' ? 'GradeSection' : kind))
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
            </select>
          </Field>
        )}
        {kind === 'Individual' && (
          <Field name="referenceId" label="Individual recipient">
            <select name="referenceId" required>
              <option value="">Choose an authorized account</option>
              {(manager ? d.accounts : d.individuals).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} · {a.id.slice(0, 8)}
                </option>
              ))}
            </select>
          </Field>
        )}
        {manager && kind === 'Subject' && (
          <Field name="sectionId" label="Optional subject section">
            <select name="sectionId">
              <option value="">All permitted sections offering this subject</option>
              {d.references
                .filter((r) => r.kind === 'GradeSection')
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
            </select>
          </Field>
        )}
        <fieldset>
          <legend>Explicit recipient roles</legend>
          {(manager ? roleNames : ['Student', 'Teacher']).map((r) => (
            <label key={r} className="check">
              <input type="checkbox" name={`role-${r}`} defaultChecked={r === 'Student'} />
              {r}
            </label>
          ))}
        </fieldset>
        <Field name="reason" label="Notice creation reason" required />
        <Save busy={busy}>Save private notice draft</Save>
      </form>
    </section>
  );
}
