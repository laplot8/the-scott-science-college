'use client';
import { clientFetch } from '@/lib/client-request';

import { useState, useEffect } from 'react';
import { useConfirmation } from '@/components/ui/confirmation-provider';
import { useEditorReady } from './use-editor-ready';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { useToast } from '@/components/ui/toast-provider';
import {
  TextField,
  Textarea,
  Select,
  Checkbox,
  FormField,
  RequiredIndicator,
  RequiredNote,
} from '@/components/ui/primitives';
import {
  faqCategories,
  helpfulLinks,
  type FaqDraft,
  type WebsiteKind,
  noticeDraftSchema,
} from '@/lib/content/website-records';
import { StudioStatusBadge } from '@/components/studio/studio-status-badge';
import { Plus, Bell, HelpCircle, History } from 'lucide-react';

type RecordDto = {
  id: string;
  version: number;
  state: string;
  kind: WebsiteKind;
  content: FaqDraft;
  updatedAt: string;
  updatedBy: string;
  history?: { version: number; action: string; at: string; actorId: string }[];
};

export const blankFaq: FaqDraft = {
  title: '',
  slug: '',
  category: 'admissions',
  answer: '',
  links: [],
  sortOrder: 0,
  sourceReference: '',
  developmentOnly: true,
  publishedAt: null,
  expiresAt: null,
};

export function WebsiteDesk({ kind, role }: { kind: WebsiteKind; role: string }) {
  const askConfirmation = useConfirmation();
  const ready = useEditorReady();
  const [rows, setRows] = useState<RecordDto[]>([]);
  const [selected, setSelected] = useState<RecordDto | null>(null);
  const [content, setContent] = useState<FaqDraft>({ ...blankFaq });
  const [history, setHistory] = useState<NonNullable<RecordDto['history']>>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  const [state, setState] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const notify = useToast();

  const isNotice = kind === 'notices';

  useEffect(() => {
    let ignore = false;
    clientFetch(`/api/editor/website/${kind}?page=1`)
      .then((res) => res.json())
      .then((result) => {
        if (!ignore && result.success) {
          setRows(result.data.items);
          setTotal(result.data.total);
          setPage(1);
          setLoaded(true);
        }
      })
      .catch((error) => {
        if (ignore) return;
        setFailed(true);
        setStatus(error instanceof Error ? error.message : 'Could not load records. Please retry.');
      });
    return () => {
      ignore = true;
    };
  }, [kind]);

  const patch = <K extends keyof FaqDraft>(k: K, value: FaqDraft[K]) =>
    setContent((old) => ({ ...old, [k]: value }));

  function normalize(raw: unknown): FaqDraft {
    if (kind !== 'notices') return raw as FaqDraft;
    const value = noticeDraftSchema.parse(raw);
    return { ...value, answer: value.body, category: 'help', links: [] };
  }

  function payload() {
    if (kind !== 'notices') return content;
    const { answer, category, links, ...base } = content;
    void category;
    void links;
    return { ...base, body: answer };
  }

  async function read(id = '', targetPage = page) {
    setBusy(true);
    setStatus('');
    try {
      const response = await clientFetch(
        `/api/editor/website/${kind}${id ? `/${id}` : `?q=${encodeURIComponent(q)}&state=${state}&page=${targetPage}`}`,
      );
      const result = await response.json();
      if (!result.success) throw new Error(result.error.message);
      if (id) {
        setSelected(result.data);
        setContent(normalize(result.data.content));
        setHistory(result.data.history);
        setConfirm(false);
      } else {
        setRows(result.data.items);
        setTotal(result.data.total);
        setPage(targetPage);
        setLoaded(true);
      }
    } catch (error) {
      setFailed(true);
      setStatus(error instanceof Error ? error.message : 'Service unavailable. Retry.');
    } finally {
      setBusy(false);
    }
  }

  async function save(action = 'save-draft', revision?: number) {
    if (
      action === 'archive' &&
      !(await askConfirmation({
        title: 'Archive this record?',
        description: 'It will leave public pages. Revisions remain recoverable.',
        confirmLabel: 'Archive',
        destructive: true,
      }))
    )
      return;
    setBusy(true);
    setStatus('');
    try {
      const response = await clientFetch(
        `/api/editor/website/${kind}${selected ? `/${selected.id}` : ''}`,
        {
          method: selected ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            selected
              ? {
                  version: selected.version,
                  action,
                  content: payload(),
                  confirmAccuracy: confirm,
                  ...(revision !== undefined ? { revision } : {}),
                }
              : { content: payload() },
          ),
        },
      );
      const result = await response.json();
      if (!result.success)
        throw new Error(
          `${result.error.message} ${Object.values(result.error.fields ?? {})
            .flat()
            .join(' ')}`,
        );
      setSelected(result.data);
      setContent(normalize(result.data.content));
      setConfirm(false);
      setFailed(false);
      setStatus(
        `Saved ${result.data.state} · version ${result.data.version}. Ordinary edits remove publication approval.`,
      );
      notify('Content saved.', 'success');
    } catch (error) {
      setFailed(true);
      setStatus(error instanceof Error ? error.message : 'Unable to save. Your edits remain here.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="website-desk">
      {/* Left Column: Finder & List */}
      <section className="card studio-card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          {isNotice ? (
            <Bell size={20} style={{ color: 'var(--studio-navy)' }} />
          ) : (
            <HelpCircle size={20} style={{ color: 'var(--studio-navy)' }} />
          )}
          <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--studio-navy)' }}>
            Find content
          </h2>
        </div>

        <form
          method="post"
          className="directory-filters"
          onSubmit={(event) => {
            event.preventDefault();
            void read('', 1);
          }}
        >
          <FormField id="desk-q" label="Search content">
            <TextField
              id="desk-q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              maxLength={100}
              placeholder="Search by keywords..."
            />
          </FormField>

          <div style={{ marginTop: 12 }}>
            <FormField id="desk-state" label="Content status">
              <Select id="desk-state" value={state} onChange={(e) => setState(e.target.value)}>
                {['', 'draft', 'review', 'published', 'archived'].map((v) => (
                  <option key={v} value={v}>
                    {v ? v.charAt(0).toUpperCase() + v.slice(1) : 'All statuses'}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <Button disabled={busy}>Find records</Button>
            <Button
              type="button"
              data-discard-changes
              variant="outline"
              onClick={() => {
                setSelected(null);
                setContent({ ...blankFaq });
                setHistory([]);
                setStatus('New draft. Nothing is saved yet.');
                setConfirm(false);
              }}
            >
              <Plus size={14} style={{ marginRight: 4 }} />
              New record
            </Button>
          </div>
        </form>

        <p style={{ fontSize: '0.82rem', color: 'var(--studio-text-subtle)', marginTop: 14 }}>
          Newest changes first. {loaded ? `${total} records.` : 'Load records to begin.'}
        </p>

        {loaded && !rows.length && (
          <p style={{ fontSize: '0.84rem', color: 'var(--studio-text-muted)' }}>
            No matching records found.
          </p>
        )}

        <ul style={{ listStyle: 'none', padding: 0, margin: '12px 0 0' }}>
          {rows.map((row) => (
            <li
              key={row.id}
              style={{
                borderBottom: '1px solid var(--studio-border)',
                padding: '8px 0',
              }}
            >
              <Button
                data-discard-changes
                variant="text"
                disabled={busy}
                onClick={() => void read(row.id)}
                style={{
                  textAlign: 'left',
                  width: '100%',
                  justifyContent: 'flex-start',
                  padding: '6px 8px',
                  borderRadius: 6,
                  background:
                    selected?.id === row.id ? 'var(--studio-sidebar-hover)' : 'transparent',
                  fontSize: '0.86rem',
                  color: selected?.id === row.id ? 'var(--studio-navy)' : 'var(--studio-text)',
                  fontWeight: selected?.id === row.id ? 600 : 400,
                }}
              >
                <span
                  style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                >
                  {row.content.title} · {row.state}
                </span>
              </Button>
            </li>
          ))}
        </ul>

        {(page > 1 || page * 20 < total) && (
          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            {page > 1 && (
              <Button variant="outline" size="sm" onClick={() => void read('', page - 1)}>
                Previous records
              </Button>
            )}
            {page * 20 < total && (
              <Button variant="outline" size="sm" onClick={() => void read('', page + 1)}>
                Next records
              </Button>
            )}
          </div>
        )}
      </section>

      {/* Right Column: Editor Workspace */}
      <section className="card studio-card" style={{ padding: 24 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 16,
            paddingBottom: 12,
            borderBottom: '1px solid var(--studio-border)',
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--studio-navy)' }}>
              {selected ? 'Edit record' : 'Create draft'}
            </h2>
            <p
              style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--studio-text-subtle)' }}
            >
              Manual save. Unsaved changes stay only in this tab.{' '}
              {selected && `Version ${selected.version} · ${selected.state}`}
            </p>
          </div>
          {selected && <StudioStatusBadge state={selected.state} />}
        </div>

        <form
          method="post"
          className="inquiry-form"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <fieldset
            disabled={busy || !ready}
            className="inquiry-fields"
            style={{ border: 'none', padding: 0, margin: 0 }}
          >
            <legend className="sr-only">{isNotice ? 'Announcement content' : 'FAQ content'}</legend>
            <RequiredNote />

            <FormField
              id="record-title"
              label={isNotice ? 'Announcement title' : 'Question'}
              required
            >
              <TextField
                id="record-title"
                value={content.title}
                onChange={(e) => patch('title', e.target.value)}
                minLength={5}
                maxLength={200}
                required
                aria-required="true"
                placeholder={
                  isNotice
                    ? 'e.g. Intermediate Admissions Schedule for Session 2026-27'
                    : 'e.g. What are the admission criteria for pre-medical?'
                }
              />
            </FormField>

            <div style={{ marginTop: 16 }}>
              <FormField
                id="record-slug"
                label={isNotice ? 'Announcement key' : 'Question anchor'}
                required
                hint="Lowercase letters, numbers, and hyphens only."
              >
                <TextField
                  id="record-slug"
                  value={content.slug}
                  onChange={(e) => patch('slug', e.target.value)}
                  pattern="[a-z0-9]+(-[a-z0-9]+)*"
                  maxLength={120}
                  required
                  aria-required="true"
                  placeholder="e.g. admissions-schedule-2026"
                />
              </FormField>
            </div>

            {!isNotice && (
              <div style={{ marginTop: 16 }}>
                <FormField id="record-category" label="FAQ category">
                  <Select
                    id="record-category"
                    value={content.category}
                    onChange={(e) => patch('category', e.target.value as FaqDraft['category'])}
                  >
                    {Object.entries(faqCategories).map(([v, label]) => (
                      <option value={v} key={v}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>
            )}

            <div style={{ marginTop: 16 }}>
              <FormField
                id="record-answer"
                label={isNotice ? 'Announcement text' : 'Answer'}
                required
              >
                <Textarea
                  id="record-answer"
                  value={content.answer}
                  onChange={(e) => patch('answer', e.target.value)}
                  required
                  aria-required="true"
                  minLength={10}
                  maxLength={isNotice ? 2000 : 3000}
                  rows={6}
                  placeholder={
                    isNotice
                      ? 'Enter the full announcement text visible to visitors...'
                      : 'Enter the comprehensive answer...'
                  }
                />
              </FormField>
            </div>

            {!isNotice && (
              <fieldset
                style={{
                  marginTop: 16,
                  border: '1px solid var(--studio-border)',
                  borderRadius: 8,
                  padding: 16,
                }}
              >
                <legend
                  style={{
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    color: 'var(--studio-navy)',
                    padding: '0 6px',
                  }}
                >
                  Helpful links
                </legend>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                    gap: 10,
                  }}
                >
                  {Object.entries(helpfulLinks).map(([href, label]) => (
                    <label
                      className="consent-line"
                      key={href}
                      style={{ fontSize: '0.84rem', cursor: 'pointer' }}
                    >
                      <Checkbox
                        checked={content.links.includes(href as FaqDraft['links'][number])}
                        onChange={(e) =>
                          patch(
                            'links',
                            e.target.checked
                              ? [...content.links, href as FaqDraft['links'][number]]
                              : content.links.filter((v) => v !== href),
                          )
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            <div className="editor-columns" style={{ marginTop: 16 }}>
              <FormField id="record-order" label="Sort order">
                <TextField
                  id="record-order"
                  type="number"
                  min={0}
                  max={10000}
                  value={content.sortOrder}
                  onChange={(e) => patch('sortOrder', Number(e.target.value))}
                />
              </FormField>

              <FormField
                id="record-published"
                label="Publication instant (ISO with timezone)"
                hint="Pakistan time (e.g. 2026-10-15T09:00:00+05:00)"
              >
                <TextField
                  id="record-published"
                  value={content.publishedAt ?? ''}
                  onChange={(e) => patch('publishedAt', e.target.value || null)}
                  placeholder="2026-10-15T09:00:00+05:00"
                />
              </FormField>
            </div>

            <div style={{ marginTop: 16 }}>
              <FormField id="record-expires" label="Expiry instant (optional)">
                <TextField
                  id="record-expires"
                  value={content.expiresAt ?? ''}
                  onChange={(e) => patch('expiresAt', e.target.value || null)}
                  placeholder="Optional expiry date/time"
                />
              </FormField>
            </div>

            <div style={{ marginTop: 16 }}>
              <FormField
                id="record-source"
                label="Private source / management approval reference"
                hint="Internal audit reference. Never shown publicly."
              >
                <Textarea
                  id="record-source"
                  value={content.sourceReference}
                  onChange={(e) => patch('sourceReference', e.target.value)}
                  maxLength={1000}
                  rows={2}
                  placeholder="e.g. Principal Notice #124"
                />
              </FormField>
            </div>

            <div style={{ marginTop: 14 }}>
              <label className="consent-line" style={{ fontSize: '0.85rem', cursor: 'pointer' }}>
                <Checkbox
                  checked={content.developmentOnly}
                  onChange={(e) => patch('developmentOnly', e.target.checked)}
                />
                Synthetic / development only (cannot publish)
              </label>
            </div>

            {/* Action Buttons */}
            <div
              style={{
                display: 'flex',
                gap: 12,
                alignItems: 'center',
                flexWrap: 'wrap',
                marginTop: 20,
                paddingTop: 16,
                borderTop: '1px solid var(--studio-border)',
              }}
            >
              <Button type="submit">
                {busy ? 'Saving…' : selected ? 'Save draft' : 'Create draft'}
              </Button>

              {selected && (
                <>
                  <Button type="button" variant="outline" onClick={() => void save('send-review')}>
                    Send for review
                  </Button>
                  {role === 'Admin' && (
                    <>
                      <label
                        className="consent-line"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: '0.84rem',
                          cursor: 'pointer',
                          marginRight: 6,
                        }}
                      >
                        <Checkbox
                          checked={confirm}
                          onChange={(e) => setConfirm(e.target.checked)}
                        />
                        I confirm current institutional accuracy and approval. <RequiredIndicator />
                      </label>
                      <Button type="button" onClick={() => void save('publish')}>
                        Approve and publish
                      </Button>
                    </>
                  )}
                  <Button type="button" variant="outline" onClick={() => void save('archive')}>
                    Archive record
                  </Button>
                </>
              )}
            </div>
          </fieldset>
        </form>

        {status && (
          <div style={{ marginTop: 16 }}>
            <Alert
              title={failed ? 'Unable to complete' : 'Save state'}
              tone={failed ? 'error' : 'success'}
            >
              <p>{status}</p>
            </Alert>
          </div>
        )}

        {selected && (
          <div
            style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--studio-border)' }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <History size={16} style={{ color: 'var(--studio-navy)' }} />
                <h3 style={{ margin: 0, fontSize: '0.96rem', color: 'var(--studio-navy)' }}>
                  Revision history
                </h3>
              </div>
              <Button
                variant="text"
                size="sm"
                disabled={busy}
                onClick={() => void read(selected.id)}
              >
                Reload saved record and history
              </Button>
            </div>

            {history.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--studio-text-subtle)' }}>
                No historical revisions recorded.
              </p>
            ) : (
              <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {history.map((h) => (
                  <li
                    key={h.version}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 0',
                      borderBottom: '1px solid var(--studio-border)',
                      fontSize: '0.82rem',
                    }}
                  >
                    <div>
                      <strong>Version {h.version}</strong>: {h.action} ·{' '}
                      <span style={{ color: 'var(--studio-text-subtle)' }}>
                        {new Date(h.at).toISOString()}
                      </span>{' '}
                      ·{' '}
                      <span style={{ color: 'var(--studio-text-muted)' }}>editor {h.actorId}</span>
                    </div>
                    <Button
                      variant="text"
                      size="sm"
                      disabled={busy}
                      onClick={() => void save('restore', h.version)}
                    >
                      Recover version {h.version} as draft
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
