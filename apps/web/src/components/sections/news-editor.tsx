'use client';
import { apiData } from '@/lib/client-request';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  FormField,
  TextField,
  Textarea,
  Select,
  Checkbox,
  RequiredIndicator,
  RequiredNote,
} from '@/components/ui/primitives';
import { newsTypes, karachiInput, type NewsDraft } from '@/lib/content/news';
import type { EditorNews } from '@/services/news-editor';
import { RichContentEditor } from './rich-content-editor';
import type { RichBlock } from '@/lib/content/rich-content';
import { AutoSlugField } from '@/components/studio/auto-slug-field';
import { MediaPickerModal } from '@/components/studio/media-picker-modal';
import { StudioStatusBadge } from '@/components/studio/studio-status-badge';

async function editorRequest<T>(url: string, method: string, data: unknown): Promise<T> {
  return apiData<T>(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export function NewsEditor({
  initial,
  role,
  categories,
  images,
  media = [],
}: {
  initial: EditorNews | null;
  role: string;
  categories: { id: string; title: string }[];
  images: { id: string; alt: string }[];
  media?: { id: string; alt: string; kind: string }[];
}) {
  const router = useRouter();
  const [article, setArticle] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(
    initial?.state === 'draft' ? 'Draft saved. It is private.' : '',
  );
  const [failed, setFailed] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [richBody, setRichBody] = useState<RichBlock[]>(initial?.richBody ?? []);
  const [richEnabled, setRichEnabled] = useState(!!initial?.richBody.length);
  const [titleText, setTitleText] = useState(initial?.title ?? '');
  const [selectedAssetId, setSelectedAssetId] = useState(initial?.assetId ?? '');

  const dateValue = (data: FormData, name: string) =>
    data.get(name) ? `${data.get(name)}:00+05:00` : null;

  return (
    <div className="editor-workspace">
      <form
        method="post"
        className="editor-form"
        onSubmit={async (event) => {
          event.preventDefault();
          const submitter = (event.nativeEvent as SubmitEvent)
            .submitter as HTMLButtonElement | null;
          const action = submitter?.value ?? 'save-draft';
          const form = new FormData(event.currentTarget);
          const payload: NewsDraft = {
            title: String(form.get('title')),
            slug: String(form.get('slug')),
            excerpt: String(form.get('excerpt')),
            body: richEnabled ? '' : String(form.get('body') ?? ''),
            richBody: richEnabled ? richBody : [],
            authorLabel: String(form.get('authorLabel') ?? ''),
            authorKind: form.get('authorKind') as NewsDraft['authorKind'],
            newsType: form.get('newsType') as NewsDraft['newsType'],
            categoryId: String(form.get('categoryId')),
            assetId: String(form.get('assetId') || selectedAssetId),
            imageCaption: String(form.get('imageCaption')),
            sourceReference: String(form.get('sourceReference')),
            featured: form.has('featured'),
            pinned: form.has('pinned'),
            developmentOnly: form.has('developmentOnly'),
            publishedAt: dateValue(form, 'publishedAt'),
            expiresAt: dateValue(form, 'expiresAt'),
          };
          setBusy(true);
          setStatus('');
          setFailed(false);
          try {
            const saved = await editorRequest<EditorNews>(
              article ? `/api/editor/news/${article.id}` : '/api/editor/news',
              article ? 'PATCH' : 'POST',
              article
                ? { ...payload, version: article.version, action, confirmAccuracy: confirmed }
                : payload,
            );
            setArticle(saved);
            setConfirmed(false);
            setStatus(
              saved.state === 'published'
                ? 'Publication approved. Future releases stay hidden until their publication time.'
                : saved.state === 'review'
                  ? 'Article sent for administrator review.'
                  : 'Draft saved. It is private.',
            );
            if (!article) router.replace(`/studio/news/${saved.id}`);
            else router.refresh();
          } catch (error) {
            setFailed(true);
            setStatus(
              error instanceof Error ? error.message : 'The article could not be saved. Try again.',
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="studio-editor-layout">
          {/* Main Content Column */}
          <div className="studio-editor-main">
            <div className="studio-card" style={{ padding: 24, marginBottom: 20 }}>
              <RequiredNote />
              <FormField id="article-title" label="Article title" required>
                <TextField
                  id="article-title"
                  name="title"
                  required
                  aria-required="true"
                  maxLength={160}
                  defaultValue={initial?.title}
                  onChange={(e) => setTitleText(e.target.value)}
                  placeholder="e.g. Annual Science Exhibition 2026 Announces Awards"
                />
              </FormField>

              <FormField
                id="article-slug"
                label="URL slug"
                required
                hint="Lowercase letters, numbers and hyphens. Keep published URLs stable."
              >
                <AutoSlugField
                  id="article-slug"
                  name="slug"
                  defaultValue={initial?.slug ?? ''}
                  titleValue={titleText}
                  required
                />
              </FormField>

              <div className="editor-columns" style={{ marginTop: 16 }}>
                <FormField id="article-type" label="News type" required>
                  <Select
                    id="article-type"
                    name="newsType"
                    required
                    aria-required="true"
                    defaultValue={initial?.newsType ?? 'college-news'}
                  >
                    {Object.entries(newsTypes).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField id="article-category" label="Category">
                  <Select
                    id="article-category"
                    name="categoryId"
                    defaultValue={initial?.categoryId ?? ''}
                  >
                    <option value="">Use news type as category</option>
                    {categories.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.title}
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>

              <FormField id="article-excerpt" label="Short excerpt">
                <Textarea
                  id="article-excerpt"
                  name="excerpt"
                  rows={3}
                  maxLength={500}
                  defaultValue={initial?.excerpt}
                  placeholder="Provide a 1-2 sentence overview for cards and search summaries..."
                />
              </FormField>
            </div>

            {/* Content Body Card */}
            <div className="studio-card" style={{ padding: 24 }}>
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
                <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--studio-navy)' }}>
                  Article Content
                </h3>
                <label className="approval-check" style={{ margin: 0, cursor: 'pointer' }}>
                  <Checkbox
                    checked={richEnabled}
                    onChange={(event) => setRichEnabled(event.target.checked)}
                  />{' '}
                  Use rich content blocks
                </label>
              </div>

              {richEnabled ? (
                <RichContentEditor
                  blocks={richBody}
                  onChange={setRichBody}
                  images={images}
                  media={media}
                />
              ) : (
                <FormField
                  id="article-body"
                  label="Article text"
                  hint="Plain text. Separate paragraphs with a blank line; HTML is displayed as text."
                >
                  <Textarea
                    id="article-body"
                    name="body"
                    rows={16}
                    maxLength={10000}
                    defaultValue={initial?.body}
                    disabled={richEnabled}
                    aria-describedby="article-body-hint"
                    placeholder="Enter the full article story here..."
                  />
                </FormField>
              )}
            </div>
          </div>

          {/* Right Settings Sidebar */}
          <div className="studio-editor-sidebar">
            {/* Status & Actions Card */}
            <div className="studio-card" style={{ padding: 20, marginBottom: 16 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 12,
                }}
              >
                <span
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    color: 'var(--studio-text-muted)',
                    letterSpacing: '0.04em',
                  }}
                >
                  Status & Workflow
                </span>
                <div className="editor-status">
                  <StudioStatusBadge
                    state={article?.state ?? 'draft'}
                    scheduled={article?.scheduled}
                  />
                </div>
              </div>

              <p
                style={{
                  fontSize: '0.82rem',
                  color: 'var(--studio-text-subtle)',
                  lineHeight: 1.45,
                  margin: '0 0 16px',
                }}
              >
                Drafts and reviews stay private. Saving a published article as a draft removes it
                from the public site until approved again.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <Button type="submit" name="action" value="save-draft" loading={busy}>
                  Save draft
                </Button>
                {article && (
                  <Button
                    type="submit"
                    name="action"
                    value="send-review"
                    variant="secondary"
                    disabled={busy}
                  >
                    Send for review
                  </Button>
                )}
                {role === 'Admin' && article && (
                  <Button type="submit" name="action" value="publish" disabled={busy || !confirmed}>
                    Approve & publish / schedule
                  </Button>
                )}
              </div>

              {status && (
                <p
                  role={failed ? 'alert' : 'status'}
                  className={failed ? 'error' : ''}
                  aria-live="polite"
                  style={{
                    marginTop: 12,
                    fontSize: '0.82rem',
                    padding: '8px 10px',
                    borderRadius: 6,
                    background: failed ? '#fef2f2' : '#f0fdf4',
                    color: failed ? '#991b1b' : '#166534',
                    border: `1px solid ${failed ? '#fecaca' : '#bbf7d0'}`,
                  }}
                >
                  {status}
                </p>
              )}
            </div>

            {/* Cover Image Card */}
            <div className="studio-card" style={{ padding: 20, marginBottom: 16 }}>
              <MediaPickerModal
                images={images}
                selectedId={selectedAssetId}
                onSelect={(id) => setSelectedAssetId(id)}
                name="assetId"
                label="Approved cover image"
                hint={
                  images.length
                    ? 'Select an approved photo with verified alt text.'
                    : 'No approved cover images available. The public card uses a text fallback.'
                }
              />

              <div style={{ marginTop: 12 }}>
                <FormField id="article-caption" label="Image caption">
                  <TextField
                    id="article-caption"
                    name="imageCaption"
                    maxLength={300}
                    defaultValue={initial?.imageCaption}
                    placeholder="Caption for credit or context..."
                  />
                </FormField>
              </div>
            </div>

            {/* Publishing Schedule Card */}
            <div className="studio-card" style={{ padding: 20, marginBottom: 16 }}>
              <h4
                style={{
                  margin: '0 0 12px',
                  fontSize: '0.84rem',
                  color: 'var(--studio-navy)',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                Schedule & Expiry
              </h4>
              <FormField
                id="article-date"
                label="Publication date & time"
                hint="Pakistan time (Asia/Karachi, UTC+05:00). Future time schedules release."
              >
                <TextField
                  id="article-date"
                  name="publishedAt"
                  type="datetime-local"
                  defaultValue={karachiInput(initial?.publishedAt)}
                  aria-describedby="article-date-hint"
                />
              </FormField>

              <div style={{ marginTop: 12 }}>
                <FormField
                  id="article-expiry"
                  label="Expiry date & time (optional)"
                  hint="Pakistan time. Use for time-limited notices."
                >
                  <TextField
                    id="article-expiry"
                    name="expiresAt"
                    type="datetime-local"
                    defaultValue={karachiInput(initial?.expiresAt)}
                    aria-describedby="article-expiry-hint"
                  />
                </FormField>
              </div>
            </div>

            {/* Attribution Card */}
            <div className="studio-card" style={{ padding: 20, marginBottom: 16 }}>
              <h4
                style={{
                  margin: '0 0 12px',
                  fontSize: '0.84rem',
                  color: 'var(--studio-navy)',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                Attribution
              </h4>
              <FormField
                id="article-author"
                label="Verified author label"
                hint="Leave blank unless college approved."
              >
                <TextField
                  id="article-author"
                  name="authorLabel"
                  maxLength={100}
                  defaultValue={initial?.authorLabel}
                  aria-describedby="article-author-hint"
                  placeholder="e.g. Media Cell / Principal"
                />
              </FormField>

              <div style={{ marginTop: 12 }}>
                <FormField id="article-author-kind" label="Author type">
                  <Select
                    id="article-author-kind"
                    name="authorKind"
                    defaultValue={initial?.authorKind ?? 'Person'}
                  >
                    <option value="Person">Person</option>
                    <option value="Organization">Organization / editorial team</option>
                  </Select>
                </FormField>
              </div>
            </div>

            {/* Verification Reference & Policy */}
            <div className="studio-card" style={{ padding: 20, marginBottom: 16 }}>
              <FormField
                id="article-source"
                label="Source / college approval reference"
                hint="Internal evidence for factual review. Never shown publicly."
              >
                <Textarea
                  id="article-source"
                  name="sourceReference"
                  rows={2}
                  maxLength={1000}
                  defaultValue={initial?.sourceReference}
                  aria-describedby="article-source-hint"
                  placeholder="e.g. Principal circular #2026-44"
                />
              </FormField>

              <div className="editor-checks" style={{ marginTop: 14 }}>
                <label>
                  <Checkbox name="featured" defaultChecked={initial?.featured} /> Feature this story
                </label>
                <label>
                  <Checkbox name="pinned" defaultChecked={initial?.pinned} /> Pin this article when
                  its type is Notices
                </label>
                <label>
                  <Checkbox
                    name="developmentOnly"
                    defaultChecked={initial?.developmentOnly ?? true}
                  />{' '}
                  Development/test content (cannot be published)
                </label>
              </div>

              {role === 'Admin' && article && (
                <div
                  style={{
                    marginTop: 14,
                    paddingTop: 12,
                    borderTop: '1px solid var(--studio-border)',
                  }}
                >
                  <label
                    className="approval-check"
                    style={{ fontSize: '0.82rem', cursor: 'pointer' }}
                  >
                    <Checkbox
                      checked={confirmed}
                      onChange={(event) => setConfirmed(event.target.checked)}
                    />{' '}
                    I have verified the facts, source reference, names and any image permissions for
                    this release. <RequiredIndicator />
                  </label>
                </div>
              )}
            </div>

            {/* Navigation & Destructive Actions */}
            <div className="studio-card" style={{ padding: 20 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {article && (
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/studio/news/${article.id}/preview`}>Preview saved article</Link>
                  </Button>
                )}
                <Button asChild variant="outline" size="sm">
                  <Link href="/studio/news">Back to articles</Link>
                </Button>

                {article && article.state !== 'archived' && (
                  <Button
                    type="button"
                    variant="text"
                    disabled={busy}
                    style={{ color: 'var(--studio-error)', marginTop: 8 }}
                    onClick={async () => {
                      setBusy(true);
                      setFailed(false);
                      setStatus('');
                      try {
                        const saved = await editorRequest<EditorNews>(
                          `/api/editor/news/${article.id}`,
                          'DELETE',
                          { version: article.version },
                        );
                        setArticle(saved);
                        setStatus(
                          'Article archived and removed from the public site. Its content is retained.',
                        );
                        router.refresh();
                      } catch (error) {
                        setFailed(true);
                        setStatus(error instanceof Error ? error.message : 'Archival failed.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Archive article
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

export function NewsCategoryCreator() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [failed, setFailed] = useState(false);
  return (
    <details className="category-editor studio-card" style={{ padding: 20 }}>
      <summary
        style={{
          fontWeight: 600,
          color: 'var(--studio-navy)',
          cursor: 'pointer',
          padding: '4px 0',
        }}
      >
        + Add approved news category
      </summary>
      <form
        method="post"
        style={{ marginTop: 16 }}
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          setBusy(true);
          setFailed(false);
          setStatus('');
          try {
            await editorRequest('/api/editor/news/categories', 'POST', {
              title: data.get('title'),
              slug: data.get('slug'),
              sourceReference: data.get('sourceReference'),
              confirmAccuracy: data.has('confirmAccuracy'),
            });
            form.reset();
            setStatus('Approved category added.');
            router.refresh();
          } catch (error) {
            setFailed(true);
            setStatus(error instanceof Error ? error.message : 'Category could not be saved.');
          } finally {
            setBusy(false);
          }
        }}
      >
        <RequiredNote />
        <FormField id="category-title" label="Category name" required>
          <TextField
            id="category-title"
            name="title"
            maxLength={80}
            required
            aria-required="true"
          />
        </FormField>
        <FormField id="category-slug" label="Category slug" required>
          <TextField
            id="category-slug"
            name="slug"
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={160}
            required
            aria-required="true"
          />
        </FormField>
        <FormField id="category-source" label="Category approval reference" required>
          <TextField
            id="category-source"
            name="sourceReference"
            maxLength={1000}
            required
            aria-required="true"
          />
        </FormField>
        <label className="approval-check">
          <Checkbox name="confirmAccuracy" required aria-required="true" /> I confirm the college
          has approved this category. <RequiredIndicator />
        </label>
        <div style={{ marginTop: 12 }}>
          <Button type="submit" loading={busy}>
            Add category
          </Button>
        </div>
        {status && (
          <p
            role={failed ? 'alert' : 'status'}
            style={{
              marginTop: 8,
              fontSize: '0.82rem',
              color: failed ? 'var(--studio-error)' : 'var(--studio-success)',
            }}
          >
            {status}
          </p>
        )}
      </form>
    </details>
  );
}
