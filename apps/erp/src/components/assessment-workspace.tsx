'use client';
import { useState } from 'react';
import type { assessmentView, studentResults } from '@/server/assessments/service';
import { points, statuses } from '@/server/assessments/schema';
import { useDomainView } from './use-domain-view';
import { Field, Save, Feedback, safeForm, useDomainAction } from './domain-forms';
type View = Awaited<ReturnType<typeof assessmentView>>;
const values = (f: HTMLFormElement) => Object.fromEntries(new FormData(f));
export function AssessmentWorkspace({
  csrf,
  actions,
  userId,
}: {
  csrf: string;
  actions: string[];
  userId: string;
}) {
  const view = useDomainView<View>('assessments', 'view'),
    action = useDomainAction('assessments', csrf),
    [query, setQuery] = useState(''),
    results = useDomainView<Awaited<ReturnType<typeof studentResults>>>(
      'assessments',
      `results${query ? '?' + query : ''}`,
      actions.includes('assessment.read') && !actions.includes('assessment.write'),
    ),
    d = view.data,
    busy = view.loading || action.busy;
  async function run(
    path: string,
    input: unknown,
    message = 'Assessment revision saved with audit history.',
  ) {
    const r = await action.run(path, input, 'POST', message);
    if (r) {
      view.reload();
      results.reload();
    }
    return r;
  }
  if (!d)
    return (
      <>
        <Feedback error={view.error} message="" />
        {view.loading ? (
          <p role="status">Loading authorized assessments…</p>
        ) : (
          <button onClick={view.reload}>Retry assessments</button>
        )}
      </>
    );
  if (d.mode === 'Student') {
    const r = results.data ?? d.results;
    return (
      <>
        <Feedback error={results.error} message="" />
        <h2>Own published result history</h2>
        <p>
          Missing, absent, exempt and a genuine zero have different meanings. Unreviewed corrections
          do not change the current published result.
        </p>
        <form
          {...safeForm}
          onSubmit={(e) => {
            e.preventDefault();
            const f = values(e.currentTarget),
              q = new URLSearchParams();
            for (const [k, v] of Object.entries(f)) if (v) q.set(k, String(v));
            setQuery(q.toString());
          }}
        >
          <Field name="from" label="Results from" type="date" />
          <Field name="to" label="Results through" type="date" />
          <Field name="subjectId" label="Subject filter">
            <select name="subjectId">
              <option value="">All recorded subjects</option>
              {[...new Set(d.results.rows.map((r) => r.subjectId))].map((id) => (
                <option key={id} value={id}>
                  {d.results.rows.find((r) => r.subjectId === id)?.subjectName ??
                    'Recorded subject'}
                </option>
              ))}
            </select>
          </Field>
          <Field name="history" label="Result versions">
            <select name="history">
              <option value="false">Current publications</option>
              <option value="true">All historical publications</option>
            </select>
          </Field>
          <Save busy={results.loading}>Filter own results</Save>
        </form>
        <button onClick={results.reload}>Refresh own results</button>
        <p>
          Scored: {r.summary.recorded} · Not recorded: {r.summary.notRecorded} · Absent:{' '}
          {r.summary.absent} · Exempt: {r.summary.exempt}
        </p>
        <p>
          Current published total {points(r.summary.totalUnits)} / assessed maximum{' '}
          {points(r.summary.assessedMaximumUnits)}.{' '}
          {r.summary.percentageBasisPoints === null
            ? 'Percentage/grade pending configured scheme and complete sources.'
            : `${points(r.summary.percentageBasisPoints)}% · ${r.summary.grade}`}
        </p>
        {!r.rows.length && <p>No published results match these filters.</p>}
        <div className="table-wrap" role="region" aria-label="Own published results" tabIndex={0}>
          <table className="registry-table">
            <caption>Own published results</caption>
            <thead>
              <tr>
                <th>Assessment / date</th>
                <th>State</th>
                <th>Points</th>
                <th>Grade</th>
                <th>Teacher remark</th>
                <th>Publication</th>
              </tr>
            </thead>
            <tbody>
              {r.rows.map((row) => (
                <tr key={row.publicationId}>
                  <td>
                    {row.title}
                    <br />
                    {row.subjectName} · {row.termName}
                    <br />
                    {row.date}
                  </td>
                  <td>{row.status}</td>
                  <td>
                    {row.scoreUnits === null ? 'Not assessed' : points(row.scoreUnits)} /{' '}
                    {points(row.maximumUnits)}
                  </td>
                  <td>
                    {row.grade ?? 'PolicyPending'}
                    {row.percentageBasisPoints !== null
                      ? ` · ${points(row.percentageBasisPoints)}%`
                      : ''}
                    <br />
                    {row.grading
                      ? `${row.grading.name} v${row.grading.version} (synthetic)`
                      : 'No configured grading version'}
                  </td>
                  <td>{row.remark || 'No recorded remark'}</td>
                  <td>
                    v{row.publicationNumber}
                    <br />
                    <a
                      href={`/api/assessments/${row.assessmentId}/sheet?publicationId=${row.publicationId}`}
                    >
                      Download own result sheet
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  }
  return (
    <>
      <Feedback error={action.error || view.error} message={action.message} />
      <button onClick={view.reload} disabled={busy}>
        Refresh assessments
      </button>
      <p>
        Synthetic policy v{d.policy?.version} · edit {d.policy?.editDays} days · correction{' '}
        {d.policy?.correctionDays} days · independent Principal review required. Missing publication{' '}
        {d.policy?.allowNotRecorded ? 'explicitly allowed for demo' : 'blocked'}. No live grading
        policy is approved.
      </p>
      {d.aggregate && (
        <aside className="learning-summary">
          <h2>Permitted published aggregates</h2>
          <p>
            {d.aggregate.assessments} assessments · {d.aggregate.scored} Scored ·{' '}
            {d.aggregate.notRecorded} NotRecorded · {d.aggregate.absent} Absent ·{' '}
            {d.aggregate.exempt} Exempt. Source score total {points(d.aggregate.totalUnits)}; no
            rank or institutional average is inferred.
          </p>
        </aside>
      )}
      {actions.includes('assessment.write') && (
        <section>
          <h2>Create test or examination</h2>
          <form
            {...safeForm}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = values(e.currentTarget);
              await run(
                'create',
                {
                  assignmentId: f.assignmentId,
                  termId: f.termId,
                  date: f.date,
                  kind: f.kind,
                  title: f.title,
                  maximum: f.maximum,
                  ...(f.schemeId ? { schemeId: f.schemeId } : {}),
                  reason: f.reason,
                },
                'Assessment Draft created; roster starts NotRecorded.',
              );
            }}
          >
            <Field name="assignmentId" label="Assessment teaching assignment">
              <select name="assignmentId" required>
                <option value="">Choose your dated assignment</option>
                {d.assignments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} ({a.start} to {a.end}, end exclusive)
                  </option>
                ))}
              </select>
            </Field>
            <Field name="termId" label="Assessment term">
              <select name="termId" required>
                <option value="">Choose an existing synthetic term</option>
                {d.terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} · {t.start} to {t.end}
                  </option>
                ))}
              </select>
            </Field>
            <Field name="date" label="Assessment academic date" type="date" required />
            <Field name="kind" label="Assessment kind">
              <select name="kind">
                <option>Test</option>
                <option>Exam</option>
              </select>
            </Field>
            <Field name="title" label="Synthetic assessment title" required />
            <Field name="maximum" label="Maximum points" required />
            <Field name="schemeId" label="Configured synthetic grading version">
              <select name="schemeId">
                <option value="">No grading; raw points/status only</option>
                {d.schemes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} v{s.version} — synthetic
                  </option>
                ))}
              </select>
            </Field>
            <Field name="reason" label="Assessment creation reason" required />
            <Save busy={busy}>Create assessment draft</Save>
          </form>
        </section>
      )}
      <section>
        <h2>Assigned work and submitted reviews</h2>
        {!d.assessments.length && (
          <p>No editable assigned assessments or permitted submitted reviews.</p>
        )}
        {d.assessments.map((a) => (
          <article className="learning-item" key={a._id} aria-label={a.title}>
            <h3>{a.title}</h3>
            <p>
              {a.date} · {a.kind} · {a.state} · source revision {a.workRevision} · version{' '}
              {a.version} · maximum {points(a.maximumUnits)}
            </p>
            {a.currentPublicationId && (
              <p>
                Existing publication remains available to enrolled Students during a correction.
              </p>
            )}
            <div className="table-wrap" role="region" aria-label={`Marks ${a.title}`} tabIndex={0}>
              <table className="registry-table">
                <caption>Source marks for {a.title}</caption>
                <thead>
                  <tr>
                    <th>Student identifier</th>
                    <th>State / points</th>
                    <th>Recorded remark</th>
                    <th>Revision</th>
                  </tr>
                </thead>
                <tbody>
                  {a.marks.map((m) => (
                    <tr key={m._id}>
                      <td>
                        {m.code}
                        <br />
                        {m.name}
                      </td>
                      <td>
                        {m.status} ·{' '}
                        {m.scoreUnits === undefined ? 'Not assessed' : points(m.scoreUnits)}
                      </td>
                      <td>{m.remark || 'No recorded remark'}</td>
                      <td>{m.version}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {a.teacherUserId === userId && a.state === 'Draft' && (
              <>
                <form
                  {...safeForm}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = values(e.currentTarget);
                    await run(`${a._id}/marks`, {
                      version: a.version,
                      marks: [
                        {
                          studentId: f.studentId,
                          status: f.status,
                          ...(f.status === 'Scored' ? { score: f.score } : {}),
                          remark: f.remark,
                        },
                      ],
                      reason: f.reason,
                    });
                  }}
                >
                  <Field name="studentId" label={`Student for ${a.title}`}>
                    <select name="studentId" required>
                      <option value="">Choose a stable student identifier</option>
                      {a.marks.map((m) => (
                        <option key={m.studentId} value={m.studentId}>
                          {m.code} · {m.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field name="status" label={`Mark state ${a.title}`}>
                    <select name="status">
                      {statuses.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </Field>
                  <Field name="score" label={`Obtained points ${a.title}`} />
                  <Field name="remark" label={`Teacher remark ${a.title}`} maxLength={300} />
                  <Field name="reason" label={`Mark reason ${a.title}`} required />
                  <Save busy={busy}>Save source mark</Save>
                </form>
                <Decision
                  label="Submit for independent review"
                  busy={busy}
                  reasonLabel={`Submission reason ${a.title}`}
                  save={(reason) =>
                    run(
                      `${a._id}/submit`,
                      { version: a.version, reason },
                      'Submitted for independent review; not visible as a new result.',
                    )
                  }
                />
              </>
            )}
            {a.teacherUserId === userId && ['Published', 'Corrected'].includes(a.state) && (
              <Decision
                label="Begin audited correction"
                busy={busy}
                reasonLabel={`Correction reason ${a.title}`}
                save={(reason) =>
                  run(
                    `${a._id}/correct`,
                    { version: a.version, reason },
                    'Separate correction Draft created; published source retained.',
                  )
                }
              />
            )}
            {actions.includes('assessment.review') && a.state === 'InReview' && (
              <form
                {...safeForm}
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = values(e.currentTarget);
                  await run(
                    `${a._id}/review`,
                    { version: a.version, decision: f.decision, reason: f.reason },
                    'Independent review saved with publication/history when approved.',
                  );
                }}
              >
                <Field name="decision" label={`Review decision ${a.title}`}>
                  <select name="decision">
                    <option value="Return">Return to Teacher</option>
                    <option value="Publish">Publish reviewed revision</option>
                  </select>
                </Field>
                <Field name="reason" label={`Review reason ${a.title}`} required />
                <Save busy={busy}>Record independent review</Save>
              </form>
            )}
          </article>
        ))}
      </section>
      {actions.includes('assessment.policy') && (
        <section>
          <h2>Synthetic grading and reviewer policy</h2>
          <p>
            Scheme versions are immutable. Create a new version record for changed thresholds;
            published snapshots remain reproducible. Live policy approval is pending.
          </p>
          <form
            {...safeForm}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = values(e.currentTarget);
              try {
                const bands = String(f.bands)
                  .split('\n')
                  .filter(Boolean)
                  .map((line) => {
                    const [label, n] = line.split(',');
                    return { label: label.trim(), minimumBasisPoints: Number(n) };
                  });
                await run('schemes', {
                  name: f.name,
                  syntheticOnly: true,
                  bands,
                  reason: f.reason,
                });
              } catch {
                action.setError('Use one LABEL,minimum-basis-points row per line.');
              }
            }}
          >
            <Field name="name" label="Synthetic scheme name" required />
            <Field name="bands" label="Grade bands LABEL,minimum basis points">
              <textarea
                name="bands"
                required
                placeholder="Enter explicitly chosen demo bands; final threshold must be0"
              />
            </Field>
            <Field name="reason" label="Scheme reason" required />
            <Save busy={busy}>Create immutable synthetic scheme</Save>
          </form>
          <form
            {...safeForm}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = values(e.currentTarget);
              await run('policy', {
                version: d.policy!.version,
                editDays: Number(f.editDays),
                correctionDays: Number(f.correctionDays),
                allowNotRecorded: f.allowNotRecorded === 'on',
                reason: f.reason,
              });
            }}
          >
            <Field
              name="editDays"
              label="Synthetic assessment edit days"
              type="number"
              required
              defaultValue={String(d.policy?.editDays)}
            />
            <Field
              name="correctionDays"
              label="Synthetic correction days"
              type="number"
              required
              defaultValue={String(d.policy?.correctionDays)}
            />
            <label className="check">
              <input
                name="allowNotRecorded"
                type="checkbox"
                defaultChecked={d.policy?.allowNotRecorded}
              />
              Allow explicitly labelled NotRecorded publication in synthetic demo
            </label>
            <Field name="reason" label="Assessment policy reason" required />
            <Save busy={busy}>Version synthetic assessment policy</Save>
          </form>
        </section>
      )}
    </>
  );
}
function Decision({
  label,
  busy,
  reasonLabel,
  save,
}: {
  label: string;
  busy: boolean;
  reasonLabel: string;
  save: (reason: string) => Promise<unknown>;
}) {
  return (
    <form
      {...safeForm}
      onSubmit={async (e) => {
        e.preventDefault();
        await save(String(values(e.currentTarget).reason));
      }}
    >
      <Field name="reason" label={reasonLabel} required />
      <Save busy={busy}>{label}</Save>
    </form>
  );
}
