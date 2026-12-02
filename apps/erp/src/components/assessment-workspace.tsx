'use client';
import { useState } from 'react';
import type { assessmentView, studentResults } from '@/server/assessments/service';
import { StudentResults } from './student-results';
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
      <div className="student-experience student-results academic-panel">
        <Feedback error={results.error} message="" />
        <div className="academic-record-heading">
          <h2>Own published result history</h2>
          <button className="secondary" onClick={results.reload}>
            Refresh own results
          </button>
        </div>
        <p>
          Missing, absent, exempt and a genuine zero have different meanings. Unreviewed corrections
          do not change the current published result.
        </p>
        <details className="academic-task">
          <summary>Filter results and versions</summary>
          <form
            className="student-result-filters"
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
        </details>
        {results.loading ? (
          <p role="status">Loading own published results…</p>
        ) : results.error ? (
          <p>Results could not be refreshed. Retry before relying on the displayed history.</p>
        ) : (
          <StudentResults results={r} />
        )}
      </div>
    );
  }
  return (
    <>
      <Feedback error={action.error || view.error} message={action.message} />
      {actions.includes('assessment.write') && (
        <details className="academic-task">
          <summary>Create test or examination</summary>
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
              <select
                name="assignmentId"
                defaultValue={d.assignments.length === 1 ? d.assignments[0].id : ''}
                required
              >
                <option value="">Choose your dated assignment</option>
                {d.assignments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} ({a.start} to {a.end}, end exclusive)
                  </option>
                ))}
              </select>
            </Field>
            <Field name="termId" label="Assessment term">
              <select
                name="termId"
                defaultValue={d.terms.length === 1 ? d.terms[0].id : ''}
                required
              >
                <option value="">Choose an academic term</option>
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
            <Field name="title" label="Test or exam title" required />
            <Field name="maximum" label="Maximum points">
              <input name="maximum" inputMode="decimal" required />
            </Field>
            <Field name="schemeId" label="Grading scheme">
              <select name="schemeId">
                <option value="">No grading; raw points/status only</option>
                {d.schemes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} v{s.version}
                  </option>
                ))}
              </select>
            </Field>
            <Field name="reason" label="Assessment creation reason" required />
            <Save busy={busy}>Create assessment draft</Save>
          </form>
        </details>
      )}
      <section className="academic-panel">
        <div className="academic-record-heading">
          <div>
            <h2>Assigned work and submitted reviews</h2>
            <p>
              {d.assessments.length} shown ·{' '}
              {d.assessments.filter((assessment) => assessment.state === 'InReview').length} in
              review
            </p>
          </div>
          <button onClick={view.reload} disabled={busy}>
            Refresh assessments
          </button>
        </div>
        {!d.assessments.length && (
          <p className="academic-empty">
            No editable assigned assessments or permitted submitted reviews.
          </p>
        )}
        {d.assessments.map((a) => (
          <article className="learning-item" key={a._id} aria-label={a.title}>
            <div className="academic-record-heading">
              <h3>{a.title}</h3>
              <span className="academic-status" data-state={a.state}>
                {a.state === 'InReview' ? 'In review' : a.state}
              </span>
            </div>
            <p>
              {a.date} · {a.kind} · Maximum {points(a.maximumUnits)} points
            </p>
            <details className="academic-task">
              <summary>
                {actions.includes('assessment.review') && a.state === 'InReview'
                  ? 'Review assessment'
                  : a.teacherUserId === userId && a.state === 'Draft'
                    ? 'Manage source marks'
                    : 'View source marks and history'}
              </summary>
              <p>
                Source revision {a.workRevision} · Version {a.version}
              </p>
              {a.currentPublicationId && (
                <p>
                  Existing publication remains available to enrolled Students during a correction.
                </p>
              )}
              <div
                className="table-wrap"
                role="region"
                aria-label={`Marks ${a.title}`}
                tabIndex={0}
              >
                <table className="registry-table">
                  <caption>Source marks for {a.title}</caption>
                  <thead>
                    <tr>
                      <th>Student / Roll No.</th>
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
                        <option value="">Choose a student</option>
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
            </details>
          </article>
        ))}
      </section>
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
      <details className="academic-task">
        <summary>Assessment rules</summary>
        <p>
          Synthetic policy v{d.policy?.version} · edit {d.policy?.editDays} days · correction{' '}
          {d.policy?.correctionDays} days · independent Principal review required. Missing
          publication {d.policy?.allowNotRecorded ? 'explicitly allowed for demo' : 'blocked'}. No
          live grading policy is approved.
        </p>
      </details>
      {actions.includes('assessment.policy') && (
        <details className="academic-task">
          <summary>Grading scheme and review policy</summary>
          <p>
            Scheme versions are reproducible and preserved. Create a new version for changed
            thresholds.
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
            <Field name="name" label="Grading scheme name" required />
            <Field name="bands" label="Grade bands LABEL,minimum basis points">
              <textarea
                name="bands"
                required
                placeholder="Enter grade bands; final threshold must be 0"
              />
            </Field>
            <Field name="reason" label="Scheme reason" required />
            <Save busy={busy}>Create grading scheme</Save>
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
              label="Assessment edit window (days)"
              type="number"
              required
              defaultValue={String(d.policy?.editDays)}
            />
            <Field
              name="correctionDays"
              label="Correction window (days)"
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
              Allow explicitly labelled NotRecorded publication in assessment policy
            </label>
            <Field name="reason" label="Assessment policy reason" required />
            <Save busy={busy}>Save assessment policy</Save>
          </form>
        </details>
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
