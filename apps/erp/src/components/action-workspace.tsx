'use client';
import { useState, useRef } from 'react';
import Link from 'next/link';
import type { actionsView, proposeAction } from '@/server/ai/actions';
import type { ActionInput } from '@/server/ai/actions-schema';
import { useDomainView } from './use-domain-view';
import { domainApi, Field, Save, safeForm, useHydrated } from './domain-forms';
const labels: Record<ActionInput['tool'], string> = {
  requestScopedReport: 'Request a scoped academic report',
  recordAttendance: 'Record assigned lesson attendance',
  requestOwnLeave: 'Request my own leave',
  createDiaryDraft: 'Create assigned class diary draft',
  draftNotice: 'Draft a permitted notice',
  prepareOfficeRequest: 'Prepare an office support request',
  reviewLeaveRequest: 'Review an existing leave request',
  reviewFeeRequest: 'Review an existing governed fee request',
};
const localInstant = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso)) + ' PKT';
function ReviewedFields({ value }: { value: unknown }) {
  if (Array.isArray(value))
    return (
      <ul>
        {value.map((v, i) => (
          <li key={i}>
            <ReviewedFields value={v} />
          </li>
        ))}
      </ul>
    );
  if (value && typeof value === 'object')
    return (
      <dl>
        {Object.entries(value).map(([key, v]) => (
          <div key={key}>
            <dt>
              {key === 'amount'
                ? 'Amount (PKR minor units)'
                : key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())}
            </dt>
            <dd>
              <ReviewedFields value={v} />
            </dd>
          </div>
        ))}
      </dl>
    );
  return (
    <span>
      {value === '' || value === null || value === undefined ? 'Not provided' : String(value)}
    </span>
  );
}
export function ActionWorkspace({ csrf }: { csrf: string }) {
  const conversationId = useRef('');
  const [date, setDate] = useState(''),
    [tool, setTool] = useState<ActionInput['tool']>('recordAttendance'),
    [proposal, setProposal] = useState<Awaited<ReturnType<typeof proposeAction>> | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [confirmed, setConfirmed] = useState(false),
    [acknowledged, setAcknowledged] = useState(false);
  const view = useDomainView<Awaited<ReturnType<typeof actionsView>>>(
      'assistant',
      `actions${date ? '?date=' + date : ''}`,
    ),
    hydrated = useHydrated();
  const selected = view.data?.allowed.includes(tool) ? tool : view.data?.allowed[0];
  async function prepare(form: HTMLFormElement) {
    conversationId.current ||= crypto.randomUUID();
    setBusy(true);
    setError('');
    setMessage('');
    setProposal(null);
    setConfirmed(false);
    setAcknowledged(false);
    const f = Object.fromEntries(new FormData(form)),
      lesson = view.data?.lessons.find((l) => l.id === f.occurrenceId);
    let input: unknown;
    if (selected === 'recordAttendance')
      input = {
        occurrenceId: f.occurrenceId,
        absentCodes: String(f.absentCodes)
          .split(/[\s,]+/)
          .filter(Boolean),
        reason: f.reason,
      };
    if (selected === 'requestScopedReport')
      input = {
        kind: f.reportKind,
        sectionId: f.reportSection,
        from: f.reportFrom,
        to: f.reportTo,
        language: 'bilingual',
        ...(f.reportSubject ? { subjectId: f.reportSubject } : {}),
        ...(f.reportStudent ? { studentId: f.reportStudent } : {}),
      };
    if (selected === 'requestOwnLeave')
      input = { personId: f.personId, start: f.start, end: f.end, reason: f.reason, evidence: '' };
    if (selected === 'createDiaryDraft')
      input = {
        occurrenceId: f.occurrenceId,
        kind: 'Diary',
        title: f.title,
        body: f.body,
        publishAt: new Date().toISOString(),
        reason: f.reason,
      };
    if (selected === 'draftNotice')
      input = {
        title: f.title,
        body: f.body,
        start: f.start,
        end: f.end,
        reason: f.reason,
        audience: lesson
          ? {
              kind: 'Subject',
              referenceId: lesson.subjectId,
              sectionId: lesson.sectionId,
              assignmentId: lesson.assignmentId,
              roles: ['Student'],
            }
          : { kind: 'School', roles: ['Student'] },
      };
    if (selected === 'prepareOfficeRequest')
      input = { category: f.category, title: f.title, body: f.body };
    if (selected === 'reviewLeaveRequest' || selected === 'reviewFeeRequest')
      input = {
        id: f.targetId,
        decision: {
          [selected === 'reviewLeaveRequest' ? 'expectedVersion' : 'version']: Number(f.version),
          decision: f.decision,
          reason: f.reason,
        },
      };
    try {
      const p = await domainApi<Awaited<ReturnType<typeof proposeAction>>>(
        'assistant',
        'actions',
        {
          operation: 'Propose',
          payload: { tool: selected, input, conversationId: conversationId.current },
        },
        csrf,
      );
      setProposal(p);
      setMessage('Proposal prepared. No business change has been committed.');
      view.reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function decide(operation: 'Confirm' | 'Cancel') {
    if (!proposal) return;
    setBusy(true);
    setError('');
    try {
      const result = await domainApi<{ resourceId?: string }>(
        'assistant',
        'actions',
        {
          operation,
          payload:
            operation === 'Confirm'
              ? { id: proposal.id, token: proposal.token, confirm: true }
              : { id: proposal.id },
        },
        csrf,
      );
      setConfirmed(true);
      setMessage(
        operation === 'Confirm'
          ? `Persisted action receipt confirmed. Record: ${result.resourceId}`
          : 'Proposal cancelled. No business change committed.',
      );
      view.reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const roster = proposal?.preview && 'rows' in proposal.preview ? proposal.preview.rows : null;
  return (
    <>
      <nav aria-label="Breadcrumb">
        <Link href="/dashboard">Workspace</Link> / <Link href="/assistant">Private assistant</Link>{' '}
        / Guarded actions
      </nav>
      <p>
        Local deterministic demonstration, not a real AI model. Review the exact proposal before
        confirming. No external messages or direct free-text salary/grade posting. Review of an
        existing financial request still requires an independent approver and fresh MFA.
      </p>
      {view.loading && <p role="status">Loading authorized actions…</p>}
      {(view.error || error) && <p role="alert">{view.error || error}</p>}
      {message && <p role="status">{message}</p>}
      {view.data?.adapter === 'disabled' && (
        <p role="status">
          Local adapter disabled. Preparing and confirming actions is unavailable.
        </p>
      )}
      <form
        {...safeForm}
        onSubmit={(e) => {
          e.preventDefault();
          setDate(String(new FormData(e.currentTarget).get('date')));
          setProposal(null);
        }}
      >
        <Field
          name="date"
          label="Teaching local date"
          type="date"
          defaultValue={view.data?.date}
          required
        />
        <Save busy={busy}>Load my dated lessons</Save>
      </form>
      <label htmlFor="action-tool">Permitted action</label>
      <select
        id="action-tool"
        value={selected ?? ''}
        onChange={(e) => {
          setTool(e.target.value as ActionInput['tool']);
          setProposal(null);
        }}
      >
        {view.data?.allowed.map((t) => (
          <option key={t} value={t}>
            {labels[t]}
          </option>
        ))}
      </select>
      {!view.data?.allowed.length && !view.loading && (
        <p>No permitted action is currently available.</p>
      )}
      {selected && (
        <form
          key={selected + view.data?.date}
          {...safeForm}
          onSubmit={(e) => {
            e.preventDefault();
            void prepare(e.currentTarget);
          }}
        >
          {selected === 'requestScopedReport' && (
            <>
              <p>
                Use the <Link href="/reports">secure reporting workspace</Link> to find authorized
                section, subject and stable Student IDs. Student ID applies only to an individual
                PTM report.
              </p>
              <Field name="reportKind" label="Report output">
                <select name="reportKind">
                  <option value="StudentPTM">Individual Student PTM PDF</option>
                  <option value="ClassSummary">Class summary PDF</option>
                  <option value="CombinedPDF">Consolidated class PDF</option>
                  <option value="ZIP">ZIP of individual PDFs</option>
                </select>
              </Field>
              <Field name="reportSection" label="Authorized section ID" required />
              <Field
                name="reportSubject"
                label="Authorized subject ID (required for assigned Teacher scope)"
              />
              <Field name="reportStudent" label="Student ID for individual PTM only" />
              <Field name="reportFrom" label="Report from local date" type="date" required />
              <Field
                name="reportTo"
                label="Report through local date (inclusive)"
                type="date"
                required
              />
            </>
          )}
          {['recordAttendance', 'createDiaryDraft', 'draftNotice'].includes(selected) && (
            <Field name="occurrenceId" label="My assigned dated lesson">
              <select name="occurrenceId" required={selected !== 'draftNotice'}>
                <option value="">
                  {selected === 'draftNotice'
                    ? 'School audience requires a school notice grant'
                    : 'Choose an assigned lesson'}
                </option>
                {view.data?.lessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {selected === 'recordAttendance' && (
            <Field name="absentCodes" label="Absent stable roll numbers (comma or space separated)">
              <textarea
                name="absentCodes"
                placeholder="DEMO-…; empty means all eligible students present"
              />
            </Field>
          )}
          {selected === 'requestOwnLeave' && (
            <Field name="personId" label="My linked profile">
              <select name="personId" required>
                <option value="">Choose my profile</option>
                {view.data?.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {['requestOwnLeave', 'draftNotice'].includes(selected) && (
            <>
              <Field name="start" label="From local date" type="date" required />
              <Field name="end" label="Until local date (exclusive)" type="date" required />
            </>
          )}
          {['createDiaryDraft', 'draftNotice', 'prepareOfficeRequest'].includes(selected) && (
            <>
              <Field name="title" label="Synthetic action title" required />
              <Field name="body" label="Synthetic action details">
                <textarea name="body" required minLength={10} maxLength={6000} />
              </Field>
            </>
          )}
          {selected === 'prepareOfficeRequest' && (
            <Field name="category" label="Office request category">
              <select name="category">
                <option>General</option>
                <option>Technical</option>
              </select>
            </Field>
          )}
          {['reviewLeaveRequest', 'reviewFeeRequest'].includes(selected) && (
            <>
              <p>
                Use the actual ID/version from{' '}
                <Link href={selected === 'reviewLeaveRequest' ? '/attendance' : '/fees'}>
                  the governed request workspace
                </Link>
                . The preview displays the source and proposed decision.
              </p>
              <Field name="targetId" label="Existing request ID" required />
              <Field name="version" label="Expected request version" type="number" required />
              <Field name="decision" label="Independent decision">
                <select name="decision">
                  <option>Approved</option>
                  <option>Rejected</option>
                </select>
              </Field>
            </>
          )}
          {!['prepareOfficeRequest', 'requestScopedReport'].includes(selected) && (
            <Field name="reason" label="Action reason" required maxLength={300} />
          )}
          <Save busy={busy || view.loading || view.data?.adapter === 'disabled'}>
            Prepare proposal only
          </Save>
        </form>
      )}
      {proposal && (
        <section aria-label="Exact action preview">
          <h2>Review {labels[proposal.tool]}</h2>
          <p>
            Proposal {proposal.id} · expires {localInstant(proposal.expiresAt)} · Asia/Karachi.
            Synthetic policy only.
          </p>
          {roster ? (
            <>
              <p>
                {'counts' in proposal.preview &&
                  proposal.preview.counts &&
                  `${proposal.preview.counts.total} eligible · ${proposal.preview.counts.present} Present · ${proposal.preview.counts.absent} Absent · ${proposal.preview.counts.leave} Leave`}
              </p>
              <div className="table-wrap">
                <table className="attendance-table">
                  <caption>Exact proposed attendance roster</caption>
                  <thead>
                    <tr>
                      <th>Stable roll</th>
                      <th>Name</th>
                      <th>Proposed status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roster.map((r) => (
                      <tr key={r.studentId}>
                        <td>{r.code}</td>
                        <td>{r.name}</td>
                        <td>{r.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="proposal-diff">
              <ReviewedFields
                value={'proposed' in proposal.preview ? proposal.preview.proposed : {}}
              />
              {'currentSource' in proposal.preview && (
                <>
                  <h3>Existing governed source</h3>
                  <ReviewedFields value={proposal.preview.currentSource} />
                </>
              )}
            </div>
          )}
          <p>
            External guardian delivery remains BlockedConfiguration. Drafts do not publish
            themselves. Money in governed request details uses exact PKR minor units.
          </p>
          <label className="check">
            <input
              type="checkbox"
              checked={acknowledged}
              disabled={confirmed || busy}
              onChange={(e) => setAcknowledged(e.target.checked)}
            />{' '}
            I reviewed the exact records and explicitly confirm this action.
          </label>
          <div className="actions">
            <button
              disabled={!hydrated || !acknowledged || busy || confirmed}
              onClick={() => void decide('Confirm')}
            >
              Confirm reviewed action once
            </button>
            <button disabled={busy || confirmed} onClick={() => void decide('Cancel')}>
              Cancel proposal
            </button>
          </div>
        </section>
      )}
      <section>
        <h2>This session’s action history</h2>
        <p>Only metadata is listed; confirmation secrets are never restored after refresh.</p>
        {view.data?.history.map((h) => (
          <p key={h.id}>
            {labels[h.tool]} · {h.state} · {localInstant(h.at)} · {h.id}
          </p>
        ))}
      </section>
    </>
  );
}
