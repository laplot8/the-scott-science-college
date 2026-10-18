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
import {
  galleryCategories,
  type GalleryAlbumDraft,
  type GalleryItemDraft,
} from '@/lib/content/gallery';
import { karachiInput } from '@/lib/content/news';
import type { EditorAlbum, EditorPhoto } from '@/services/gallery-editor';
async function request<T>(url: string, method: string, data: unknown): Promise<T> {
  return apiData<T>(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}
export function GalleryAlbumEditor({
  initial,
  role,
}: {
  initial: EditorAlbum | null;
  role: string;
}) {
  const router = useRouter();
  const [album, setAlbum] = useState(initial);
  const [status, setStatus] = useState(
    initial?.state === 'draft' ? 'Album draft saved. It is private.' : '',
  );
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  return (
    <div className="editor-workspace">
      <Badge>{album?.state ?? 'New draft'}</Badge>
      <p>
        Approve photographs and their captions before publishing the album. Saving a published album
        as a draft removes it from public view.
      </p>
      <form
        method="post"
        className="editor-form"
        onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const action =
            ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value ??
            'save-draft';
          const fields: GalleryAlbumDraft = {
            title: String(data.get('title')),
            slug: String(data.get('slug')),
            description: String(data.get('description')),
            category: data.get('category') as GalleryAlbumDraft['category'],
            sourceReference: String(data.get('sourceReference')),
            developmentOnly: data.has('developmentOnly'),
            eventDate: data.get('eventDate') ? `${data.get('eventDate')}T00:00:00+05:00` : null,
            publishedAt: data.get('publishedAt') ? `${data.get('publishedAt')}:00+05:00` : null,
          };
          setBusy(true);
          setFailed(false);
          setStatus('');
          try {
            const saved = await request<EditorAlbum>(
              album ? `/api/editor/gallery/albums/${album.id}` : '/api/editor/gallery/albums',
              album ? 'PATCH' : 'POST',
              album
                ? { ...fields, action, version: album.version, confirmAccuracy: confirmed }
                : fields,
            );
            setAlbum(saved);
            setConfirmed(false);
            setStatus(
              saved.state === 'published'
                ? 'Album publication approved. Scheduled albums stay hidden until release.'
                : saved.state === 'review'
                  ? 'Album sent for administrator review.'
                  : 'Album draft saved. It is private.',
            );
            if (!album) router.replace(`/studio/gallery/${saved.id}`);
            else router.refresh();
          } catch (error) {
            setFailed(true);
            setStatus(error instanceof Error ? error.message : 'The album could not be saved.');
          } finally {
            setBusy(false);
          }
        }}
      >
        <FormField id="album-title" label="Album title">
          <TextField
            id="album-title"
            name="title"
            required
            minLength={3}
            maxLength={160}
            defaultValue={initial?.title}
          />
        </FormField>
        <FormField id="album-slug" label="Album URL slug">
          <TextField
            id="album-slug"
            name="slug"
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={160}
            defaultValue={initial?.slug}
          />
        </FormField>
        <FormField id="album-description" label="Album description">
          <Textarea
            id="album-description"
            name="description"
            rows={3}
            maxLength={3000}
            defaultValue={initial?.description}
          />
        </FormField>
        <div className="editor-columns">
          <FormField id="album-category" label="Album category">
            <Select id="album-category" name="category" defaultValue={initial?.category ?? 'other'}>
              {Object.entries(galleryCategories).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </FormField>
          <FormField id="album-event-date" label="Verified event date (optional)">
            <TextField
              id="album-event-date"
              name="eventDate"
              type="date"
              defaultValue={initial?.eventDate ? karachiInput(initial.eventDate).slice(0, 10) : ''}
            />
          </FormField>
        </div>
        <FormField
          id="album-release"
          label="Album publication date & time"
          hint="Pakistan time (UTC+05:00). A future release keeps the album private until then."
        >
          <TextField
            id="album-release"
            name="publishedAt"
            type="datetime-local"
            defaultValue={karachiInput(initial?.publishedAt)}
            aria-describedby="album-release-hint"
          />
        </FormField>
        <FormField id="album-source" label="Album source / approval reference">
          <Textarea
            id="album-source"
            name="sourceReference"
            rows={2}
            maxLength={1000}
            defaultValue={initial?.sourceReference}
          />
        </FormField>
        <label className="approval-check">
          <Checkbox name="developmentOnly" defaultChecked={initial?.developmentOnly ?? true} />{' '}
          Development/test album (cannot be published)
        </label>
        {role === 'Admin' && album && (
          <label className="approval-check">
            <Checkbox checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> I have
            confirmed this album’s title, event details and photo permissions with the college.
          </label>
        )}
        <div className="editor-actions">
          <Button type="submit" name="action" value="save-draft" loading={busy}>
            Save album draft
          </Button>
          {album && (
            <Button
              type="submit"
              name="action"
              value="send-review"
              variant="secondary"
              disabled={busy}
            >
              Send album for review
            </Button>
          )}
          {role === 'Admin' && album && (
            <Button type="submit" name="action" value="publish" disabled={busy || !confirmed}>
              Approve album publication
            </Button>
          )}
        </div>
      </form>
      <p role={failed ? 'alert' : 'status'} className={failed ? 'error' : ''}>
        {status}
      </p>
      <div className="editor-actions">
        <Button asChild variant="outline">
          <Link href="/studio/gallery">Back to albums</Link>
        </Button>
        {album?.state === 'published' && (
          <Button asChild variant="outline">
            <Link href={`/gallery/${album.slug}`}>View public album</Link>
          </Button>
        )}
        {album && album.state !== 'archived' && (
          <Button
            type="button"
            variant="text"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setFailed(false);
              try {
                const saved = await request<EditorAlbum>(
                  `/api/editor/gallery/albums/${album.id}`,
                  'DELETE',
                  {
                    version: album.version,
                  },
                );
                setAlbum(saved);
                setStatus('Album archived. Its photographs and metadata are retained.');
                router.refresh();
              } catch (error) {
                setFailed(true);
                setStatus(error instanceof Error ? error.message : 'Archival failed.');
              } finally {
                setBusy(false);
              }
            }}
          >
            Archive album
          </Button>
        )}
      </div>
    </div>
  );
}
export function GalleryPhotoEditor({
  initial,
  albumId,
  role,
  images,
}: {
  initial: EditorPhoto | null;
  albumId: string;
  role: string;
  images: { id: string; alt: string }[];
}) {
  const router = useRouter();
  const [photo, setPhoto] = useState(initial);
  const [status, setStatus] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const prefix = initial?.id ?? 'new';
  return (
    <section
      className="photo-editor"
      aria-label={initial ? `Edit photograph: ${initial.title}` : 'Add a photograph'}
    >
      <h3>{initial ? initial.title : 'Add a photograph'}</h3>
      {photo && <Badge>{photo.state}</Badge>}
      <form
        method="post"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          const action =
            ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value ??
            'save-draft';
          const fields: GalleryItemDraft = {
            title: String(data.get('title')),
            assetId: String(data.get('assetId')),
            alt: String(data.get('alt')),
            caption: String(data.get('caption')),
            sortOrder: Number(data.get('sortOrder')),
            sourceReference: String(data.get('sourceReference')),
            developmentOnly: data.has('developmentOnly'),
          };
          setBusy(true);
          setFailed(false);
          setStatus('');
          try {
            const saved = await request<EditorPhoto>(
              photo
                ? `/api/editor/gallery/photos/${photo.id}`
                : `/api/editor/gallery/albums/${albumId}/photos`,
              photo ? 'PATCH' : 'POST',
              photo
                ? { ...fields, action, version: photo.version, confirmAccuracy: confirmed }
                : fields,
            );
            if (photo) setPhoto(saved);
            else form.reset();
            setConfirmed(false);
            setStatus(
              saved.state === 'published'
                ? 'Photograph and caption approved.'
                : saved.state === 'review'
                  ? 'Photograph sent for review.'
                  : 'Photograph draft saved.',
            );
            router.refresh();
          } catch (error) {
            setFailed(true);
            setStatus(
              error instanceof Error ? error.message : 'The photograph could not be saved.',
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <FormField id={`photo-asset-${prefix}`} label="Approved photograph">
          <Select
            id={`photo-asset-${prefix}`}
            name="assetId"
            defaultValue={initial?.assetId ?? ''}
            required
          >
            <option value="">Choose a photograph</option>
            {images.map((v) => (
              <option key={v.id} value={v.id}>
                {v.alt}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField id={`photo-title-${prefix}`} label="Photograph title">
          <TextField
            id={`photo-title-${prefix}`}
            name="title"
            required
            minLength={3}
            maxLength={160}
            defaultValue={initial?.title}
          />
        </FormField>
        <FormField id={`photo-alt-${prefix}`} label="Meaningful image alt text">
          <TextField
            id={`photo-alt-${prefix}`}
            name="alt"
            required
            minLength={5}
            maxLength={500}
            defaultValue={initial?.alt}
          />
        </FormField>
        <FormField id={`photo-caption-${prefix}`} label="Verified photograph caption">
          <Textarea
            id={`photo-caption-${prefix}`}
            name="caption"
            required
            minLength={3}
            maxLength={500}
            defaultValue={initial?.caption}
          />
        </FormField>
        <div className="editor-columns">
          <FormField id={`photo-sort-${prefix}`} label="Sort order">
            <TextField
              id={`photo-sort-${prefix}`}
              name="sortOrder"
              type="number"
              min={0}
              max={10000}
              defaultValue={initial?.sortOrder ?? 0}
              required
            />
          </FormField>
          <FormField id={`photo-source-${prefix}`} label="Photograph approval reference">
            <TextField
              id={`photo-source-${prefix}`}
              name="sourceReference"
              maxLength={1000}
              defaultValue={initial?.sourceReference}
            />
          </FormField>
        </div>
        <label className="approval-check">
          <Checkbox name="developmentOnly" defaultChecked={initial?.developmentOnly ?? true} />{' '}
          Development/test photograph (cannot be published)
        </label>
        {role === 'Admin' && photo && (
          <label className="approval-check">
            <Checkbox checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> I have
            verified this photograph’s caption, attribution and consent.
          </label>
        )}
        <div className="editor-actions">
          <Button type="submit" name="action" value="save-draft" loading={busy}>
            Save photograph draft
          </Button>
          {photo && (
            <Button
              type="submit"
              name="action"
              value="send-review"
              variant="secondary"
              disabled={busy}
            >
              Send photograph for review
            </Button>
          )}
          {role === 'Admin' && photo && (
            <Button type="submit" name="action" value="publish" disabled={busy || !confirmed}>
              Approve photograph
            </Button>
          )}
        </div>
      </form>
      <p role={failed ? 'alert' : 'status'} className={failed ? 'error' : ''}>
        {status}
      </p>
      {photo && photo.state !== 'archived' && (
        <Button
          type="button"
          variant="text"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setFailed(false);
            try {
              const saved = await request<EditorPhoto>(
                `/api/editor/gallery/photos/${photo.id}`,
                'DELETE',
                {
                  version: photo.version,
                },
              );
              setPhoto(saved);
              setStatus('Photograph archived. Its file and metadata are retained.');
              router.refresh();
            } catch (error) {
              setFailed(true);
              setStatus(error instanceof Error ? error.message : 'Archival failed.');
            } finally {
              setBusy(false);
            }
          }}
        >
          Archive photograph
        </Button>
      )}
    </section>
  );
}
