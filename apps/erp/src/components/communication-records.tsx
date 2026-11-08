'use client';

import { useState } from 'react';
import type { communicationView } from '@/server/communications/service';
import { roleNames } from '@/server/identity/types';
import { transitions } from '@/server/communications/schema';
import { Field, Save, safeForm } from './domain-forms';
import { PrivateAttachments } from './private-attachments';
import { OfficeBadge, OfficeEmpty, OfficeTime } from './office-presentation';

export type CommunicationView = Awaited<ReturnType<typeof communicationView>>;
type View = CommunicationView;
type Notice = View['notices'][number];
type Ticket = View['tickets'][number];
export type CommunicationRun = (path: string, input: unknown, message?: string) => Promise<unknown>;
type Run = CommunicationRun;
const values = (f: HTMLFormElement) => Object.fromEntries(new FormData(f));

export function noticeState(notice: Pick<Notice, 'state' | 'start' | 'end'>, today: string) {
  if (notice.state === 'InReview') return 'In review';
  if (notice.state !== 'Published') return notice.state;
  if (notice.start > today) return 'Scheduled';
  return notice.end <= today ? 'Ended' : 'Active';
}

export function ticketState(value: Ticket['state']) {
  return value === 'InProgress' ? 'In progress' : value;
}

function noticeAudience(n: Notice, d: View) {
  const audience = n.audience;
  if (!audience) return null;
  const reference = [...d.references, ...d.accounts, ...d.individuals].find(
    ({ id }) => id === audience.referenceId,
  );
  const assignment = d.assignments.find(({ id }) => id === audience.assignmentId);
  const section = d.references.find(({ id }) => id === audience.sectionId);
  return [
    audience.kind,
    reference?.name ?? assignment?.label,
    section?.name,
    audience.roles.join(', '),
  ]
    .filter(Boolean)
    .join(' · ');
}

type RecordActions = { busy: boolean; run: Run; csrf: string; userId: string; reload: () => void };

export function NoticeCard({
  n,
  d,
  busy,
  run,
  csrf,
  userId,
  reload,
}: RecordActions & { n: Notice; d: View }) {
  const state = noticeState(n, d.today);
  const audience = noticeAudience(n, d);
  return (
    <article className="office-record" id={`notice-${n._id}`} aria-label={n.title}>
      <div className="office-heading">
        <h3>{n.title}</h3>
        <OfficeBadge label={state} tone={state === 'Active' ? 'positive' : 'pending'} />
      </div>
      <p className="office-meta">
        <span>
          Starts <time dateTime={n.start}>{n.start}</time>
        </span>
        <span>
          Ends before <time dateTime={n.end}>{n.end}</time>
        </span>
      </p>
      {audience && <p className="office-meta">Audience: {audience}</p>}
      {n.canReview && <p>Ready for independent review.</p>}
      <details className="office-record-details">
        <summary>{n.canReview ? 'Read and review notice' : 'Read notice'}</summary>
        <div className="office-detail">
          <p className="preserve-lines">{n.body}</p>
          {n.publishedAt && (
            <p className="office-meta">
              Published <OfficeTime value={n.publishedAt} />
            </p>
          )}
          {n.recipientCount !== undefined && (n.canTransition || n.canReview) && (
            <p>{n.recipientCount} recipients in the publication snapshot.</p>
          )}
          {n.canEdit && (
            <details>
              <summary>Edit notice draft</summary>
              <form
                className="office-form"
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
            reload={reload}
            visibility
          />
          {n.canTransition && (
            <form
              className="office-form"
              {...safeForm}
              onSubmit={async (e) => {
                e.preventDefault();
                const f = values(e.currentTarget);
                await run(
                  `notices/${n._id}/${f.next}`,
                  { version: n.version, reason: f.reason },
                  'Notice updated. Publication requires independent review.',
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
              className="office-form"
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
        </div>
      </details>
    </article>
  );
}

export function TicketCard({
  t,
  d,
  busy,
  run,
  csrf,
  userId,
  reload,
  actions,
}: RecordActions & { t: Ticket; d: View; actions: string[] }) {
  const routing =
    t.routing === 'Assigned'
      ? t.handler
        ? 'Assigned to you'
        : 'Assigned to an authorized handler'
      : t.routing === 'NeedsTriage'
        ? 'Awaiting assignment'
        : 'Awaiting a designated handler';
  return (
    <article className="office-record" id={`ticket-${t._id}`} aria-label={t.reference}>
      <div className="office-heading">
        <h3>{t.title}</h3>
        <OfficeBadge
          label={ticketState(t.state)}
          tone={t.state === 'Resolved' || t.state === 'Closed' ? 'positive' : 'pending'}
        />
      </div>
      <p className="office-meta">
        {t.category} · {t.reference} · {routing}
      </p>
      <p className="office-meta">
        <span>
          Opened <OfficeTime value={t.createdAt} />
        </span>
        <span>
          Updated <OfficeTime value={t.updatedAt} />
        </span>
      </p>
      <details className="office-record-details">
        <summary>
          {t.canTriage && t.state !== 'Closed' ? 'View and assign ticket' : 'View ticket'}
        </summary>
        <div className="office-detail">
          <p className="preserve-lines">{t.body}</p>
          {t.routing === 'PolicyPending' && (
            <p>No designated handler is available. This case stays private.</p>
          )}
          {t.canTriage && t.state !== 'Closed' && (
            <form
              className="office-form"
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
          <h4>Conversation</h4>
          {!t.messages.length && <p>No updates yet.</p>}
          <ol>
            {t.messages.map((m) => (
              <li key={m.id}>
                <strong>
                  {m.author} ·{' '}
                  {m.visibility === 'Public'
                    ? 'Reporter and assigned handlers'
                    : 'Assigned handlers only'}
                </strong>
                <p className="office-meta">
                  <OfficeTime value={m.createdAt} />
                </p>
                <p className="preserve-lines">{m.text}</p>
              </li>
            ))}
          </ol>
          {t.participant && t.state !== 'Closed' && actions.includes('ticket.reply') && (
            <form
              className="office-form"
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
              reload={reload}
              visibility
              internal={t.handler}
            />
          )}
          {((t.handler && transitions[t.state].length > 0) ||
            (t.reporter && t.state === 'Resolved')) && (
            <form
              className="office-form"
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
        </div>
      </details>
    </article>
  );
}

const deliveryStates = {
  PendingInternal: 'Pending',
  Deferred: 'Scheduled',
  Completed: 'Completed',
  Failed: 'Failed',
  Cancelled: 'Cancelled',
};
const externalChannel = (state: 'BlockedConfiguration') =>
  ({ BlockedConfiguration: 'Unavailable' })[state];
export function CommunicationSettings({
  d,
  actions,
  run,
  busy,
}: {
  d: View;
  actions: string[];
  run: Run;
  busy: boolean;
}) {
  return (
    <section className="office-panel" aria-labelledby="communications-settings-title">
      <h2 id="communications-settings-title">Settings & delivery</h2>
      {actions.includes('ticket.configure') && (
        <section className="office-record">
          <h3>Designated support handlers</h3>
          <p>
            Reporters must request routing before an existing private case can reach a new handler.
          </p>
          <form
            className="office-form"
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
        <section className="office-record">
          <h3>Internal delivery jobs</h3>
          <p>The worker delivers in-app notifications. Email and WhatsApp are unavailable.</p>
          {!d.jobs.length && (
            <OfficeEmpty icon="/communications" title="No recorded delivery jobs" />
          )}
          <ul className="office-list office-clean-list">
            {d.jobs.map((j) => (
              <li key={j.id} className="office-record">
                <div className="office-heading">
                  <strong>{j.kind === 'notice-notify' ? 'Notice' : 'Support ticket'}</strong>
                  <OfficeBadge
                    label={deliveryStates[j.state]}
                    tone={
                      j.state === 'Completed'
                        ? 'positive'
                        : j.state === 'Failed'
                          ? 'negative'
                          : 'pending'
                    }
                  />
                </div>
                <p>
                  {j.delivered} internal records · {j.skipped} skipped · {j.attempt} attempts
                </p>
                <p className="office-meta">
                  Email: {externalChannel(j.external.email)} · WhatsApp:{' '}
                  {externalChannel(j.external.whatsapp)}
                </p>
                {j.lastErrorCode && (
                  <p className="office-warning">Last failure: {j.lastErrorCode}</p>
                )}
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
    </section>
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
export function NoticeForm({
  d,
  manager,
  busy,
  run,
  saved,
}: {
  d: View;
  manager: boolean;
  busy: boolean;
  run: Run;
  saved: () => void;
}) {
  const [kind, setKind] = useState('Section');
  return (
    <div className="office-detail">
      <p>Save a draft for independent review. In this demo, start the message with “Synthetic ”.</p>
      <form
        className="office-form"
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
          if (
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
              'Notice draft saved.',
            )
          )
            saved();
        }}
      >
        <Field name="title" label="Notice title" required />
        <Field name="body" label="Notice message">
          <textarea name="body" required maxLength={6000} />
        </Field>
        <div className="office-filters">
          <Field
            name="start"
            label="Notice start date"
            type="date"
            required
            defaultValue={d.today}
          />
          <Field name="end" label="Notice end date (exclusive)" type="date" required />
        </div>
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
        <fieldset className="office-picker">
          <legend>Recipient roles</legend>
          <div className="office-actions">
            {(manager ? roleNames : ['Student', 'Teacher']).map((r) => (
              <label key={r} className="check">
                <input type="checkbox" name={`role-${r}`} defaultChecked={r === 'Student'} />
                {r}
              </label>
            ))}
          </div>
        </fieldset>
        <Field name="reason" label="Notice creation reason" required />
        <Save busy={busy}>Save private notice draft</Save>
      </form>
    </div>
  );
}
