'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import type { assistantView } from '@/server/ai/service';
import type { Answer, ToolName } from '@/server/ai/schema';
import { useDomainView } from './use-domain-view';
import { useHydrated } from './domain-forms';
const labels: Record<ToolName, string> = {
  getOwnProfile: 'My profile',
  getOwnTimetable: 'My timetable',
  getOwnAttendance: 'My attendance',
  getOwnMarks: 'My published results',
  getOwnFees: 'My fee account',
  getAssignedClasses: 'My assigned classes',
  getClassAttendanceSummary: 'Assigned class attendance',
  getSubjectPerformance: 'Authorized subject performance',
  getClerkPendingRequests: 'Office pending requests',
  getPrincipalOperationalSummary: 'Authorized school overview',
};
const columnLabel = (key: string) =>
  ({ scoreUnits: 'Marks', maximumUnits: 'Maximum marks', untilExclusive: 'Until (exclusive)' })[
    key
  ] ?? key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
const displayValue = (key: string, value: unknown) =>
  value === null
    ? 'Not recorded / unavailable'
    : typeof value === 'number' && ['scoreUnits', 'maximumUnits'].includes(key)
      ? `${Math.floor(value / 100)}.${String(value % 100).padStart(2, '0')}`
      : String(value ?? '');
const columns = (answer: Answer) => Object.keys(answer.rows[0] ?? {}).filter((key) => key !== 'id');
export function AssistantWorkspace({ csrf }: { csrf: string }) {
  const hydrated = useHydrated(),
    view = useDomainView<Awaited<ReturnType<typeof assistantView>>>('assistant', ''),
    request = useRef<AbortController | null>(null);
  const [turns, setTurns] = useState<{ question: string; answer: Answer }[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [tool, setTool] = useState('');
  async function submit(form: HTMLFormElement) {
    const data = new FormData(form),
      controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    const message = String(data.get('message'));
    const input = {
      message,
      language: String(data.get('language')),
      ...(tool ? { tool } : {}),
      ...(turns.at(-1)?.answer.tool ? { followUpTool: turns.at(-1)!.answer.tool } : {}),
      ...Object.fromEntries(
        ['from', 'to', 'sectionId', 'subjectId'].flatMap((k) =>
          data.get(k) ? [[k, String(data.get(k))]] : [],
        ),
      ),
    };
    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
        body: JSON.stringify(input),
      });
      const body = (await response.json()) as {
        ok: boolean;
        data: Answer;
        error?: { message: string };
      };
      if (!response.ok || !body.ok)
        throw new Error(body.error?.message ?? 'The read failed. Try again.');
      setTurns((t) => [...t, { question: message, answer: body.data }].slice(-10));
      view.reload();
    } catch (e) {
      setError(
        controller.signal.aborted
          ? 'Read cancelled. No business records were changed.'
          : (e as Error).message,
      );
    } finally {
      setBusy(false);
      request.current = null;
    }
  }
  if (!view.data || view.data.adapter === 'disabled') {
    return (
      <section className="office-premium" aria-label="Assistant availability">
        <div className="office-panel">
          {view.loading ? (
            <p role="status">Checking assistant availability…</p>
          ) : (
            <p>
              {view.error
                ? 'Assistant availability could not be checked.'
                : 'The local assistant is unavailable. No external provider is configured.'}
            </p>
          )}
          {!view.loading && (
            <div className="office-actions">
              <button type="button" className="secondary" onClick={view.reload}>
                Check availability again
              </button>
            </div>
          )}
        </div>
      </section>
    );
  }
  return (
    <>
      <p>
        <strong>Local deterministic demo — not a real AI model.</strong> Read authorized records in
        English, اردو or Roman Urdu. External processing is disabled.
      </p>
      <p>
        <Link href="/assistant/actions">Prepare a guarded action with explicit confirmation</Link>
      </p>
      {(view.error || error) && <p role="alert">{view.error || error}</p>}
      <button disabled={busy || view.loading} onClick={view.reload}>
        Refresh available tools
      </button>
      <form
        method="post"
        action="/api/identity/form-unavailable"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(e.currentTarget);
        }}
      >
        <label htmlFor="ai-language">Answer language</label>
        <select id="ai-language" name="language">
          <option value="en">English</option>
          <option value="ur">اردو</option>
          <option value="roman">Roman Urdu</option>
        </select>
        <label htmlFor="ai-tool">Read source</label>
        <select id="ai-tool" value={tool} onChange={(e) => setTool(e.target.value)}>
          <option value="">Ask or continue previous read</option>
          {view.data?.availableTools.map((t) => (
            <option key={t} value={t}>
              {labels[t]}
            </option>
          ))}
        </select>
        <label htmlFor="ai-message">Your question</label>
        <textarea
          id="ai-message"
          name="message"
          required
          maxLength={600}
          placeholder="My attendance today / meri hazri aaj / آج میری حاضری"
        />
        <p>
          Choose explicit dates when needed. “Kal/کل” is ambiguous. Reads are limited to 31 dates,
          50 displayed rows and 12 seconds.
        </p>
        <label htmlFor="ai-from">From local date</label>
        <input id="ai-from" name="from" type="date" />
        <label htmlFor="ai-to">Through local date</label>
        <input id="ai-to" name="to" type="date" />
        {['getClassAttendanceSummary', 'getSubjectPerformance'].includes(tool) && (
          <>
            <p>Use My assigned classes to find your authorized IDs.</p>
            <label htmlFor="ai-section">Assigned section ID</label>
            <input id="ai-section" name="sectionId" required />
            <label htmlFor="ai-subject">Assigned subject ID</label>
            <input id="ai-subject" name="subjectId" required />
          </>
        )}
        <div className="actions">
          <button disabled={!hydrated || busy || turns.length >= 10}>
            Read authorized sources
          </button>
          <button type="button" disabled={!busy} onClick={() => request.current?.abort()}>
            Cancel read
          </button>
          <button
            type="button"
            disabled={busy || !turns.length}
            onClick={() => {
              setTurns([]);
              setError('');
            }}
          >
            Clear local conversation
          </button>
        </div>
      </form>
      {busy && <p role="status">Reading authorized sources… You can cancel this request.</p>}
      {turns.length >= 10 && (
        <p role="status">
          Ten visible turns reached. Clear the local conversation to start again. Server rate limits
          remain active.
        </p>
      )}
      <section aria-label="Private conversation" aria-live="polite">
        {turns.map((t, i) => (
          <article
            className="learning-item"
            key={i}
            dir={t.answer.language === 'ur' ? 'rtl' : 'auto'}
          >
            <h2>
              Read {i + 1} · {t.answer.status}
            </h2>
            <p dir="auto">{t.question}</p>
            <p>{t.answer.text}</p>
            <p>
              {t.answer.filters.from} → {t.answer.filters.to} · Asia/Karachi{' '}
              {t.answer.filters.sectionId && `· Section ${t.answer.filters.sectionId}`}{' '}
              {t.answer.filters.subjectId && `· Subject ${t.answer.filters.subjectId}`}
            </p>
            <dl>
              {Object.entries(t.answer.summary).map(([key, value]) => (
                <div key={key}>
                  <dt>{columnLabel(key)}</dt>
                  <dd>{value === null ? 'Unavailable' : String(value)}</dd>
                </div>
              ))}
            </dl>
            {!!t.answer.rows.length && (
              <div
                className="table-wrap assistant-records"
                role="region"
                aria-label={`Source records for read ${i + 1}`}
                tabIndex={0}
              >
                <table>
                  <thead>
                    <tr>
                      {columns(t.answer).map((k) => (
                        <th key={k}>{columnLabel(k)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {t.answer.rows.map((r, n) => (
                      <tr key={n}>
                        {columns(t.answer).map((k) => (
                          <td key={k}>{displayValue(k, r[k])}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {t.answer.truncated && (
              <p>
                Only the first 50 authorized rows/sources are shown. Summary counts retain their
                stated source basis. Narrow the dates or open the source workspace.
              </p>
            )}
            <ul aria-label="Authorized sources">
              {t.answer.sources.map((s) => (
                <li key={`${s.href}:${s.id}`}>
                  <Link href={s.href}>{s.label}</Link> · {s.id}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>
      <details>
        <summary>Query metadata and privacy</summary>
        <p>
          {view.data?.retention} Clearing the conversation removes this tab’s visible text. Query
          metadata is separate. It contains no question, transcript, answer content or source IDs.
        </p>
        <ul>
          {view.data?.history.map((h) => (
            <li key={h.id}>
              {new Date(h.at).toLocaleString('en-PK', { timeZone: 'Asia/Karachi' })} ·{' '}
              {h.tool ? labels[h.tool] : 'No tool'} · {h.outcome}
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
