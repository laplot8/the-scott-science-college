'use client';
import { clientFetch } from '@/lib/client-request';

import { useState } from 'react';
import { useConfirmation } from '@/components/ui/confirmation-provider';
import { useEditorReady } from './use-editor-ready';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { useToast } from '@/components/ui/toast-provider';
import { TextField, Textarea, Select, Checkbox, FormField } from '@/components/ui/primitives';
import {
  faqCategories,
  helpfulLinks,
  type FaqDraft,
  type WebsiteKind,
  noticeDraftSchema,
} from '@/lib/content/website-records';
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
  const [rows, setRows] = useState<RecordDto[]>([]),
    [selected, setSelected] = useState<RecordDto | null>(null),
    [content, setContent] = useState<FaqDraft>({ ...blankFaq }),
    [history, setHistory] = useState<NonNullable<RecordDto['history']>>([]),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState(''),
    [failed, setFailed] = useState(false),
    [q, setQ] = useState(''),
    [state, setState] = useState(''),
    [page, setPage] = useState(1),
    [total, setTotal] = useState(0),
    [loaded, setLoaded] = useState(false),
    [confirm, setConfirm] = useState(false),
    notify = useToast();
  const patch = <K extends keyof FaqDraft>(key: K, value: FaqDraft[K]) =>
    setContent((old) => ({ ...old, [key]: value }));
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
        ),
        result = await response.json();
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
        ),
        result = await response.json();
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
      <section className="card">
        <h2>Find content</h2>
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
            />
          </FormField>
          <FormField id="desk-state" label="Content status">
            <Select id="desk-state" value={state} onChange={(e) => setState(e.target.value)}>
              {['', 'draft', 'review', 'published', 'archived'].map((v) => (
                <option key={v} value={v}>
                  {v || 'All statuses'}
                </option>
              ))}
            </Select>
          </FormField>
          <Button disabled={busy}>Find records</Button>
        </form>
        <p>Newest changes first. {loaded ? `${total} records.` : 'Load records to begin.'}</p>
        {loaded && !rows.length && <p>No matching records.</p>}
        <ul>
          {rows.map((row) => (
            <li key={row.id}>
              <Button
                data-discard-changes
                variant="text"
                disabled={busy}
                onClick={() => void read(row.id)}
              >
                {row.content.title} · {row.state}
              </Button>
            </li>
          ))}
        </ul>
        {page > 1 && (
          <Button variant="outline" onClick={() => void read('', page - 1)}>
            Previous records
          </Button>
        )}
        {page * 20 < total && (
          <Button variant="outline" onClick={() => void read('', page + 1)}>
            Next records
          </Button>
        )}
        <Button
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
          New record
        </Button>
      </section>
      <section className="card">
        <h2>{selected ? 'Edit record' : 'Create draft'}</h2>
        <p>
          Manual save. Unsaved changes stay only in this tab.{' '}
          {selected && `Version ${selected.version} · ${selected.state}`}
        </p>
        <form
          method="post"
          className="inquiry-form"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <fieldset disabled={busy || !ready} className="inquiry-fields">
            <legend>{kind === 'notices' ? 'Announcement content' : 'FAQ content'}</legend>
            <FormField
              id="record-title"
              label={kind === 'notices' ? 'Announcement title' : 'Question'}
            >
              <TextField
                id="record-title"
                value={content.title}
                onChange={(e) => patch('title', e.target.value)}
                minLength={5}
                maxLength={200}
                required
              />
            </FormField>
            <FormField
              id="record-slug"
              label={kind === 'notices' ? 'Announcement key' : 'Question anchor'}
            >
              <TextField
                id="record-slug"
                value={content.slug}
                onChange={(e) => patch('slug', e.target.value)}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                maxLength={120}
                required
              />
            </FormField>
            <div hidden={kind === 'notices'}>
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
            <FormField
              id="record-answer"
              label={kind === 'notices' ? 'Announcement text' : 'Answer'}
            >
              <Textarea
                id="record-answer"
                value={content.answer}
                onChange={(e) => patch('answer', e.target.value)}
                required
                minLength={10}
                maxLength={kind === 'notices' ? 2000 : 3000}
                rows={7}
              />
            </FormField>
            <fieldset hidden={kind === 'notices'}>
              <legend>Helpful links</legend>
              {Object.entries(helpfulLinks).map(([href, label]) => (
                <label className="consent-line" key={href}>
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
            </fieldset>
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
            <FormField id="record-source" label="Private source / management approval reference">
              <Textarea
                id="record-source"
                value={content.sourceReference}
                onChange={(e) => patch('sourceReference', e.target.value)}
                maxLength={1000}
              />
            </FormField>
            <FormField id="record-published" label="Publication instant (ISO with timezone)">
              <TextField
                id="record-published"
                value={content.publishedAt ?? ''}
                onChange={(e) => patch('publishedAt', e.target.value || null)}
                placeholder="2026-10-15T09:00:00+05:00"
              />
            </FormField>
            <FormField id="record-expires" label="Expiry instant (optional)">
              <TextField
                id="record-expires"
                value={content.expiresAt ?? ''}
                onChange={(e) => patch('expiresAt', e.target.value || null)}
              />
            </FormField>
            <label className="consent-line">
              <Checkbox
                checked={content.developmentOnly}
                onChange={(e) => patch('developmentOnly', e.target.checked)}
              />
              Synthetic / development only (cannot publish)
            </label>
            <Button type="submit">
              {busy ? 'Saving…' : selected ? 'Save draft' : 'Create draft'}
            </Button>
            {selected && (
              <div className="editor-actions">
                <Button type="button" variant="outline" onClick={() => void save('send-review')}>
                  Send for review
                </Button>
                {role === 'Admin' && (
                  <>
                    <label className="consent-line">
                      <Checkbox checked={confirm} onChange={(e) => setConfirm(e.target.checked)} />I
                      confirm current institutional accuracy and approval.
                    </label>
                    <Button type="button" onClick={() => void save('publish')}>
                      Approve and publish
                    </Button>
                  </>
                )}
                <Button type="button" variant="outline" onClick={() => void save('archive')}>
                  Archive record
                </Button>
              </div>
            )}
          </fieldset>
        </form>
        {status && (
          <Alert
            title={failed ? 'Unable to complete' : 'Save state'}
            tone={failed ? 'error' : 'success'}
          >
            <p>{status}</p>
          </Alert>
        )}
        {selected && (
          <>
            <Button variant="text" disabled={busy} onClick={() => void read(selected.id)}>
              Reload saved record and history
            </Button>
            <h3>Revision history</h3>
            <ul>
              {history.map((h) => (
                <li key={h.version}>
                  Version {h.version}: {h.action} · {new Date(h.at).toISOString()} · editor{' '}
                  {h.actorId}{' '}
                  <Button
                    variant="text"
                    disabled={busy}
                    onClick={() => void save('restore', h.version)}
                  >
                    Recover version {h.version} as draft
                  </Button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
