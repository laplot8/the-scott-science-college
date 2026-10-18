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
  Badge,
} from '@/components/ui/primitives';
import { newsTypes, karachiInput, type NewsDraft } from '@/lib/content/news';
import type { EditorNews } from '@/services/news-editor';
import { RichContentEditor } from './rich-content-editor';
import type { RichBlock } from '@/lib/content/rich-content';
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
  // A newly created draft navigates to its persistent editor route. Keep the
  // saved/private confirmation visible after that route remounts.
  const [status, setStatus] = useState(
    initial?.state === 'draft' ? 'Draft saved. It is private.' : '',
  );
  const [failed, setFailed] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [richBody, setRichBody] = useState<RichBlock[]>(initial?.richBody ?? []);
  const [richEnabled, setRichEnabled] = useState(!!initial?.richBody.length);
  const dateValue = (data: FormData, name: string) =>
    data.get(name) ? `${data.get(name)}:00+05:00` : null;
  return (
    <div className="editor-workspace">
      <div className="editor-status">
        <Badge tone={article?.state === 'published' ? 'success' : 'neutral'}>
          {article?.state ?? 'New draft'}
        </Badge>
        {article?.state === 'published' && (
          <span>
            {article.scheduled
              ? 'Scheduled · hidden until release'
              : 'Published · visible when effective'}
          </span>
        )}
      </div>
      <p>
        Drafts and reviews stay private. Saving a published article as a draft removes it from the
        public site until it is approved again.
      </p>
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
            assetId: String(form.get('assetId')),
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
        <FormField id="article-title" label="Article title">
          <TextField
            id="article-title"
            name="title"
            required
            maxLength={160}
            defaultValue={initial?.title}
          />
        </FormField>
        <FormField
          id="article-slug"
          label="URL slug"
          hint="Lowercase letters, numbers and hyphens. Keep published URLs stable."
        >
          <TextField
            id="article-slug"
            name="slug"
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={160}
            defaultValue={initial?.slug}
            aria-describedby="article-slug-hint"
          />
        </FormField>
        <div className="editor-columns">
          <FormField id="article-type" label="News type">
            <Select
              id="article-type"
              name="newsType"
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
          />
        </FormField>
        <div className="editor-columns">
          <FormField
            id="article-author"
            label="Verified author label"
            hint="Leave blank unless the college has approved this author credit."
          >
            <TextField
              id="article-author"
              name="authorLabel"
              maxLength={100}
              defaultValue={initial?.authorLabel}
              aria-describedby="article-author-hint"
            />
          </FormField>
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
        <label className="approval-check">
          <Checkbox
            checked={richEnabled}
            onChange={(event) => setRichEnabled(event.target.checked)}
          />{' '}
          Use rich content
        </label>
        {richEnabled && (
          <RichContentEditor
            blocks={richBody}
            onChange={setRichBody}
            images={images}
            media={media}
          />
        )}
        <FormField
          id="article-body"
          label="Article text"
          hint="Plain text. Separate paragraphs with a blank line; HTML is displayed as text."
        >
          <Textarea
            id="article-body"
            name="body"
            rows={14}
            maxLength={10000}
            defaultValue={initial?.body}
            disabled={richEnabled}
            aria-describedby="article-body-hint"
          />
        </FormField>
        <div className="editor-columns">
          <FormField
            id="article-image"
            label="Approved cover image"
            hint={
              images.length
                ? 'Only approved images with rights, consent and alt text are available.'
                : 'No approved cover images available. The public card uses a text fallback.'
            }
          >
            <Select
              id="article-image"
              name="assetId"
              defaultValue={initial?.assetId ?? ''}
              aria-describedby="article-image-hint"
            >
              <option value="">No cover image</option>
              {images.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.alt}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField id="article-caption" label="Image caption">
            <TextField
              id="article-caption"
              name="imageCaption"
              maxLength={300}
              defaultValue={initial?.imageCaption}
            />
          </FormField>
        </div>
        <div className="editor-columns">
          <FormField
            id="article-date"
            label="Publication date & time"
            hint="Pakistan time (Asia/Karachi, UTC+05:00). A future time schedules publication."
          >
            <TextField
              id="article-date"
              name="publishedAt"
              type="datetime-local"
              defaultValue={karachiInput(initial?.publishedAt)}
              aria-describedby="article-date-hint"
            />
          </FormField>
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
        <FormField
          id="article-source"
          label="Source / college approval reference"
          hint="Internal evidence for factual review. This reference is not shown publicly."
        >
          <Textarea
            id="article-source"
            name="sourceReference"
            rows={3}
            maxLength={1000}
            defaultValue={initial?.sourceReference}
            aria-describedby="article-source-hint"
          />
        </FormField>
        <div className="editor-checks">
          <label>
            <Checkbox name="featured" defaultChecked={initial?.featured} /> Feature this story
          </label>
          <label>
            <Checkbox name="pinned" defaultChecked={initial?.pinned} /> Pin this article when its
            type is Notices
          </label>
          <label>
            <Checkbox name="developmentOnly" defaultChecked={initial?.developmentOnly ?? true} />{' '}
            Development/test content (cannot be published)
          </label>
        </div>
        {role === 'Admin' && article && (
          <label className="approval-check">
            <Checkbox
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />{' '}
            I have verified the facts, source reference, names and any image permissions for
            publication.
          </label>
        )}
        <div className="editor-actions">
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
      </form>
      <p role={failed ? 'alert' : 'status'} className={failed ? 'error' : ''} aria-live="polite">
        {status}
      </p>
      <div className="editor-actions">
        <Button asChild variant="outline">
          <Link href="/studio/news">Back to articles</Link>
        </Button>
        {article && (
          <Button asChild variant="outline">
            <Link href={`/studio/news/${article.id}/preview`}>Preview saved article</Link>
          </Button>
        )}
        {article && article.state !== 'archived' && (
          <Button
            type="button"
            variant="text"
            disabled={busy}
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
                setStatus(error instanceof Error ? error.message : 'Archival failed. Try again.');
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
  );
}
export function NewsCategoryCreator() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [failed, setFailed] = useState(false);
  return (
    <details className="category-editor">
      <summary>Add an approved category</summary>
      <p>
        Default news types already provide filters. Add a custom category only when its wording has
        college approval.
      </p>
      <form
        method="post"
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
        <FormField id="category-title" label="Category name">
          <TextField id="category-title" name="title" maxLength={80} required />
        </FormField>
        <FormField id="category-slug" label="Category slug">
          <TextField
            id="category-slug"
            name="slug"
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={160}
            required
          />
        </FormField>
        <FormField id="category-source" label="Category approval reference">
          <TextField id="category-source" name="sourceReference" maxLength={1000} required />
        </FormField>
        <label className="approval-check">
          <Checkbox name="confirmAccuracy" required /> I confirm the college has approved this
          category.
        </label>
        <Button type="submit" loading={busy}>
          Add category
        </Button>
        <p role={failed ? 'alert' : 'status'}>{status}</p>
      </form>
    </details>
  );
}
