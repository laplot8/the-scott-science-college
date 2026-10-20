'use client';
import { useEffect, useRef, useState, useId } from 'react';
import type { learningView } from '@/server/learning/service';
import { Field, Feedback, Save, safeForm, useDomainAction, domainApi } from './domain-forms';
import { useDomainView } from './use-domain-view';
type View = Awaited<ReturnType<typeof learningView>>;
type FileRow = View['files'][number];
type Run = (path: string, input: unknown, message?: string) => Promise<unknown>;
const values = (form: HTMLFormElement) => Object.fromEntries(new FormData(form));
const instant = (v: string) => new Date(`${v}:00+05:00`).toISOString();
const display = (v: string) =>
  new Intl.DateTimeFormat('en-PK', {
    timeZone: 'Asia/Karachi',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(v));
const localInput = (v: string) =>
  new Date(new Date(v).getTime() + 5 * 3600000).toISOString().slice(0, 16);
function useUnsaved() {
  const [dirty, setDirty] = useState(false),
    id = useId();
  useEffect(() => {
    if (!dirty) return;
    const unload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    const leave = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!document.getElementById(id)?.contains(t) && t.closest('button,a')) {
        if (!window.confirm('Discard unsaved learning edits?')) {
          e.preventDefault();
          e.stopImmediatePropagation();
        } else {
          (document.getElementById(id) as HTMLFormElement | null)?.reset();
          setDirty(false);
        }
      }
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', leave, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', leave, true);
    };
  }, [dirty, id]);
  return { id, onChange: () => setDirty(true), saved: () => setDirty(false), dirty };
}
export function LearningWorkspace({
  csrf,
  actions,
  userId,
}: {
  csrf: string;
  actions: string[];
  userId: string;
}) {
  const [query, setQuery] = useState(''),
    view = useDomainView<View>('learning', `view${query ? '?' + query : ''}`),
    action = useDomainAction('learning', csrf),
    [history, setHistory] = useState('');
  const draft = useUnsaved(),
    d = view.data,
    teacher = actions.includes('learning.write'),
    busy = action.busy || view.loading;
  async function run(path: string, input: unknown, message = 'Saved with retained history.') {
    const r = await action.run(path, input, 'POST', message);
    if (r) view.reload();
    return r;
  }
  if (!d)
    return (
      <>
        <Feedback error={view.error} message="" />
        {view.loading ? (
          <p role="status">Loading authorized learning records…</p>
        ) : (
          <button onClick={view.reload}>Retry learning records</button>
        )}
      </>
    );
  return (
    <>
      <Feedback error={action.error || view.error} message={action.message} />
      <p>
        Synthetic policy v{d.policy.version} · edit cutoff {d.policy.editDays} days · late
        submissions {d.policy.lateMode}. College approval is pending. All times use Asia/Karachi.
      </p>
      <aside aria-label="Recorded diary and deadlines" className="learning-summary">
        <h2>Recorded diary and deadlines</h2>
        <p>
          Today: {d.widgets.today} published entries · Next day: {d.widgets.tomorrow} published
          entries.
        </p>
        {d.widgets.deadlines.length ? (
          <ul>
            {d.widgets.deadlines.map((i) => (
              <li key={i.id}>
                {i.title} — {display(i.dueAt)}
              </li>
            ))}
          </ul>
        ) : (
          <p>No recorded upcoming deadlines in your authorized audience.</p>
        )}
      </aside>
      <button onClick={view.reload} disabled={busy}>
        Refresh learning records
      </button>
      {teacher && (
        <section>
          <h2>Create diary, homework or material</h2>
          <p>
            Choose your published lesson. The server derives its subject, offering, section,
            academic year and enrolled audience.
          </p>
          <form
            {...safeForm}
            id={draft.id}
            onChange={draft.onChange}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = values(e.currentTarget);
              const r = await run(
                'items',
                {
                  occurrenceId: f.occurrenceId,
                  kind: f.kind,
                  title: f.title,
                  body: f.body,
                  publishAt: instant(String(f.publishAt)),
                  ...(f.kind === 'Assignment' ? { dueAt: instant(String(f.dueAt)) } : {}),
                  reason: f.reason,
                },
                'Draft saved; not published or notified.',
              );
              if (r) draft.saved();
            }}
          >
            <Field name="occurrenceId" label="Learning lesson">
              <select name="occurrenceId" required>
                <option value="">Choose an assigned dated lesson</option>
                {d.lessons.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.date} · {o.sectionName} · {o.subjectName}
                  </option>
                ))}
              </select>
            </Field>
            <Field name="kind" label="Learning type">
              <select name="kind">
                <option>Diary</option>
                <option>Assignment</option>
                <option>Material</option>
              </select>
            </Field>
            <Field name="title" label="Learning title" required maxLength={160} />
            <Field name="body" label="Learning content">
              <textarea name="body" required minLength={8} maxLength={6000} />
            </Field>
            <Field
              name="publishAt"
              label="Publish time (Pakistan)"
              type="datetime-local"
              required
            />
            <Field name="dueAt" label="Assignment deadline (Pakistan)" type="datetime-local" />
            <Field name="reason" label="Creation reason" required maxLength={300} />
            {draft.dirty && <p>Unsaved learning edits.</p>}
            <Save busy={busy}>Save learning draft</Save>
          </form>
        </section>
      )}
      <section>
        <h2>Subject diary and work</h2>
        <form
          {...safeForm}
          onSubmit={(e) => {
            e.preventDefault();
            const f = values(e.currentTarget),
              p = new URLSearchParams();
            for (const [k, v] of Object.entries(f)) if (v) p.set(k, String(v));
            setQuery(p.toString());
          }}
        >
          <div className="learning-filters">
            <Field name="date" label="Academic date" type="date" />
            <Field name="kind" label="Filter learning type">
              <select name="kind">
                <option>All</option>
                <option>Diary</option>
                <option>Assignment</option>
                <option>Material</option>
              </select>
            </Field>
            <Field name="sort" label="Date order">
              <select name="sort">
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </Field>
            <Field name="search" label="Search your learning records" maxLength={80} />
          </div>
          <Save busy={busy}>Apply learning filters</Save>
        </form>
        <div className="actions">
          <button
            disabled={busy}
            onClick={() => setQuery(new URLSearchParams({ date: d.today }).toString())}
          >
            Today’s diary
          </button>
          <button
            disabled={busy}
            onClick={() => setQuery(new URLSearchParams({ date: d.tomorrow }).toString())}
          >
            Next-day diary
          </button>
          <button disabled={busy} onClick={() => setQuery('')}>
            All authorized work
          </button>
        </div>
        <p>
          {d.total} authorized records · page {d.page}. Student audience is checked against
          enrollment on the academic date.
        </p>
        <aside aria-label="Diary grouped by subject" className="learning-summary">
          <h3>Subject diary · {d.diaryDate}</h3>
          {d.diaryGroups.length ? (
            <ul>
              {d.diaryGroups.map((g) => (
                <li key={`${g.sectionName}:${g.subjectName}`}>
                  <strong>
                    {g.subjectName} · {g.sectionName}
                  </strong>
                  <ul>
                    {g.entries.map((e) => (
                      <li key={e.id}>
                        {e.kind}: {e.title}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          ) : (
            <p>No published subject diary for this academic date.</p>
          )}
        </aside>
        {d.items.length === 0 && <p>No learning records match these filters.</p>}
        <div className="learning-list">
          {d.items.map((i) => (
            <article className="learning-item" key={i._id} aria-label={i.title}>
              <p className="eyebrow">
                {i.kind} · {i.date} · {i.state} · revision {i.version}
              </p>
              <h3>{i.title}</h3>
              <p>
                {i.sectionName} · {i.subjectName}
              </p>
              <p className="preserve-lines">{i.body}</p>
              <p>
                Publication: {display(i.publishAt)}
                {i.dueAt ? ` · Due: ${display(i.dueAt)}` : ''}
              </p>
              {teacher && i.teacherUserId === userId && (
                <>
                  {i.state === 'Draft' && (
                    <EditItem key={i.version} item={i} busy={busy} run={run} />
                  )}
                  {i.state !== 'Archived' && (
                    <form
                      {...safeForm}
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const f = values(e.currentTarget);
                        await run(
                          `items/${i._id}/transition`,
                          { version: i.version, transition: f.transition, reason: f.reason },
                          'Publication state saved. Notifications remain internal only.',
                        );
                      }}
                    >
                      <Field name="transition" label={`Transition ${i.title}`}>
                        <select name="transition">
                          {i.state === 'Draft' ? (
                            <option value="Publish">Publish</option>
                          ) : (
                            <option value="Revise">Unpublish for correction</option>
                          )}
                          <option value="Archive">Archive with history</option>
                        </select>
                      </Field>
                      <Field name="reason" label={`Transition reason ${i.title}`} required />
                      <Save busy={busy}>Apply publication transition</Save>
                    </form>
                  )}
                  <button
                    disabled={busy}
                    onClick={async () => {
                      try {
                        const r = await domainApi<
                          {
                            reason: string;
                            at: string;
                            before?: { title?: string };
                            after?: { title?: string };
                          }[]
                        >('learning', `history/${i._id}`);
                        setHistory(
                          r
                            .map(
                              (v) =>
                                `${display(v.at)} · ${v.reason} · ${v.before?.title ?? 'new'} → ${v.after?.title ?? 'retained'}`,
                            )
                            .join('\n'),
                        );
                      } catch (e) {
                        action.setError((e as Error).message);
                      }
                    }}
                  >
                    View edit history
                  </button>
                </>
              )}
              <Files
                parentId={i._id}
                parentKind="Item"
                files={d.files.filter((f) => f.parentId === i._id)}
                editable={teacher && i.teacherUserId === userId && i.state === 'Draft'}
                csrf={csrf}
                run={run}
                reload={view.reload}
              />
              {i.kind === 'Assignment' &&
                d.studentId &&
                i.state === 'Published' &&
                !d.submissions.some((s) => s.itemId === i._id && s.ownerId === userId) && (
                  <TextForm
                    label="Your submission text"
                    button="Create own submission draft"
                    busy={busy}
                    save={(text) =>
                      run(
                        'submissions',
                        { itemId: i._id, text },
                        'Own submission draft saved; not submitted.',
                      )
                    }
                  />
                )}
              {d.submissions
                .filter((s) => s.itemId === i._id)
                .map((s) => (
                  <section
                    key={s._id}
                    className="submission"
                    aria-label={`Submission ${s.studentCode}`}
                  >
                    <h4>
                      {s.studentCode} · {s.state}
                    </h4>
                    <p className="preserve-lines">{s.text}</p>
                    <p>
                      Attempt {s.attempt} ·{' '}
                      {s.submittedAt
                        ? `Submitted ${display(s.submittedAt)} · ${s.late ? 'Late' : 'On time'}`
                        : 'Not submitted'}
                      {s.firstSubmittedAt
                        ? ` · First submission ${display(s.firstSubmittedAt)}`
                        : ''}
                    </p>
                    {s.feedback && <p className="preserve-lines">Teacher feedback: {s.feedback}</p>}
                    {s.ownerId === userId && (
                      <>
                        <TextForm
                          key={s.version}
                          label="Revise own submission"
                          button={s.state === 'Draft' ? 'Save submission text' : 'Revise as draft'}
                          initial={s.text}
                          busy={busy}
                          save={(text) =>
                            run(
                              `submissions/${s._id}`,
                              { version: s.version, text },
                              'Submission revision retained. Submit explicitly when ready.',
                            )
                          }
                        />
                        {s.state === 'Draft' && (
                          <form
                            {...safeForm}
                            onSubmit={async (e) => {
                              e.preventDefault();
                              await run(
                                `submissions/${s._id}/submit`,
                                { version: s.version, confirm: true },
                                'Submission recorded with actual timestamp and policy.',
                              );
                            }}
                          >
                            <label className="check">
                              <input type="checkbox" required />I confirm this submission attempt
                            </label>
                            <Save busy={busy}>Submit own work</Save>
                          </form>
                        )}
                      </>
                    )}
                    <Files
                      parentId={s._id}
                      parentKind="Submission"
                      files={d.files.filter((f) => f.parentId === s._id)}
                      editable={s.ownerId === userId && s.state === 'Draft'}
                      csrf={csrf}
                      run={run}
                      reload={view.reload}
                    />
                    {teacher && i.teacherUserId === userId && s.state !== 'Draft' && (
                      <TextForm
                        label="Teacher feedback"
                        button="Record qualitative feedback"
                        busy={busy}
                        initial={s.feedback}
                        save={(feedback) =>
                          run(
                            `submissions/${s._id}/review`,
                            { version: s.version, feedback },
                            'Qualitative feedback recorded. No academic mark was invented.',
                          )
                        }
                      />
                    )}
                  </section>
                ))}
            </article>
          ))}
        </div>
        <div className="actions">
          <button
            disabled={busy || d.page === 1}
            onClick={() => {
              const p = new URLSearchParams(query);
              p.set('page', String(d.page - 1));
              setQuery(p.toString());
            }}
          >
            Previous learning page
          </button>
          <button
            disabled={busy || d.page * 20 >= d.total}
            onClick={() => {
              const p = new URLSearchParams(query);
              p.set('page', String(d.page + 1));
              setQuery(p.toString());
            }}
          >
            Next learning page
          </button>
        </div>
      </section>
      {history && (
        <section aria-label="Learning edit history">
          <h2>Retained edit history</h2>
          <p className="preserve-lines">{history}</p>
          <button onClick={() => setHistory('')}>Close edit history</button>
        </section>
      )}
      {actions.includes('learning.policy') && (
        <section>
          <h2>Synthetic learning policy</h2>
          <form
            {...safeForm}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = values(e.currentTarget);
              await run('policy', {
                version: d.policy.version,
                editDays: Number(f.editDays),
                lateMode: f.lateMode,
                reason: f.reason,
              });
            }}
          >
            <Field
              name="editDays"
              label="Synthetic edit cutoff days"
              type="number"
              required
              defaultValue={String(d.policy.editDays)}
            />
            <Field name="lateMode" label="Synthetic late submission policy">
              <select name="lateMode" defaultValue={d.policy.lateMode}>
                <option>Reject</option>
                <option>Allow</option>
              </select>
            </Field>
            <Field name="reason" label="Policy change reason" required />
            <Save busy={busy}>Version synthetic learning policy</Save>
          </form>
        </section>
      )}
    </>
  );
}
function EditItem({ item, busy, run }: { item: View['items'][number]; busy: boolean; run: Run }) {
  const draft = useUnsaved();
  return (
    <details>
      <summary>Edit current draft</summary>
      <form
        {...safeForm}
        id={draft.id}
        onChange={draft.onChange}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = values(e.currentTarget);
          if (
            await run(`items/${item._id}`, {
              version: item.version,
              title: f.title,
              body: f.body,
              publishAt: instant(String(f.publishAt)),
              ...(item.kind === 'Assignment' ? { dueAt: instant(String(f.dueAt)) } : {}),
              reason: f.reason,
            })
          )
            draft.saved();
        }}
      >
        <Field name="title" label="Revised learning title" defaultValue={item.title} required />
        <Field name="body" label="Revised learning content">
          <textarea name="body" defaultValue={item.body} required maxLength={6000} />
        </Field>
        <Field name="reason" label="Revision reason" required />
        <Field
          name="publishAt"
          label="Revised publication (Pakistan)"
          type="datetime-local"
          required
          defaultValue={localInput(item.publishAt)}
        />
        {item.dueAt && (
          <Field
            name="dueAt"
            label="Revised deadline (Pakistan)"
            type="datetime-local"
            required
            defaultValue={localInput(item.dueAt)}
          />
        )}
        {draft.dirty && <p>Unsaved learning edits.</p>}
        <Save busy={busy}>Save learning revision</Save>
      </form>
    </details>
  );
}
function TextForm({
  label,
  button,
  initial = '',
  busy,
  save,
}: {
  label: string;
  button: string;
  initial?: string;
  busy: boolean;
  save: (text: string) => Promise<unknown>;
}) {
  const draft = useUnsaved();
  return (
    <form
      {...safeForm}
      id={draft.id}
      onChange={draft.onChange}
      onSubmit={async (e) => {
        e.preventDefault();
        if (await save(String(values(e.currentTarget).text))) draft.saved();
      }}
    >
      <Field name="text" label={label}>
        <textarea name="text" defaultValue={initial} required minLength={8} maxLength={3000} />
      </Field>
      {draft.dirty && <p>Unsaved learning edits.</p>}
      <Save busy={busy}>{button}</Save>
    </form>
  );
}
function Files({
  parentId,
  parentKind,
  files,
  editable,
  csrf,
  run,
  reload,
}: {
  parentId: string;
  parentKind: 'Item' | 'Submission';
  files: FileRow[];
  editable: boolean;
  csrf: string;
  run: Run;
  reload: () => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    pending = useRef<{ signature: string; key: string } | null>(null);
  return (
    <div className="private-files">
      <h4>Private attachments</h4>
      <p>
        Local synthetic text testing only. UTF-8 .txt/.md up to64KiB; content must start “Synthetic
        ”. Quarantined files cannot be downloaded. Unavailable scanner stays blocked. 50 retained
        files /1MiB per actor.
      </p>
      <Feedback error={error} message={message} />
      {files.length === 0 && <p>No attached files.</p>}
      <ul>
        {files.map((f) => (
          <li key={f._id}>
            {f.name} · {f.bytes} bytes · {f.state} / {f.scan}{' '}
            {f.state === 'Clean' ? (
              <a href={`/api/learning/files/${f._id}`}>Download {f.name}</a>
            ) : (
              <span>Download blocked</span>
            )}
            {editable && (
              <div className="actions">
                <button
                  disabled={busy}
                  onClick={() =>
                    run(
                      `files/${f._id}/scan`,
                      { version: f.version },
                      'Scan result recorded; unavailable/rejected files remain blocked.',
                    )
                  }
                >
                  {f.scan === 'Unavailable' ? 'Retry scan' : 'Scan synthetic text'}
                </button>
                <button
                  disabled={busy}
                  onClick={() =>
                    run(
                      `files/${f._id}/unlink`,
                      { version: f.version },
                      'Attachment unlinked; private bytes/history retained.',
                    )
                  }
                >
                  Unlink attachment
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {editable && (
        <form
          {...safeForm}
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              file = new FormData(form).get('file');
            if (!(file instanceof File) || !file.size) return;
            setBusy(true);
            setError('');
            setMessage('');
            const signature = [parentId, file.name, file.size, file.lastModified].join(':');
            if (pending.current?.signature !== signature)
              pending.current = { signature, key: crypto.randomUUID() };
            try {
              const r = await fetch(`/api/learning/uploads/${parentKind}/${parentId}`, {
                method: 'POST',
                credentials: 'same-origin',
                signal: AbortSignal.timeout(20000),
                headers: {
                  'Content-Type': file.type || 'text/plain',
                  'X-File-Name': file.name,
                  'X-CSRF-Token': csrf,
                  'Idempotency-Key': pending.current.key,
                },
                body: file,
              });
              const b = await r.json();
              if (!r.ok || !b.ok)
                throw new Error(b.error?.message ?? 'Upload failed. Retry the same file.');
              pending.current = null;
              setMessage('Uploaded into quarantine. Scan explicitly before publishing.');
              form.reset();
              reload();
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Upload failed. Retry the same file.');
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field name="file" label="Synthetic private text file">
            <input type="file" name="file" required accept=".txt,.md,text/plain,text/markdown" />
          </Field>
          <Save busy={busy}>Upload into quarantine</Save>
        </form>
      )}
    </div>
  );
}
