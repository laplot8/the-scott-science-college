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
import {
  galleryCategories,
  type GalleryAlbumDraft,
  type GalleryItemDraft,
} from '@/lib/content/gallery';
import { karachiInput } from '@/lib/content/news';
import type { EditorAlbum, EditorPhoto } from '@/services/gallery-editor';
import { AutoSlugField } from '@/components/studio/auto-slug-field';
import { StudioStatusBadge } from '@/components/studio/studio-status-badge';
import { MediaPickerModal } from '@/components/studio/media-picker-modal';
import Image from 'next/image';
import { Plus, Edit2, X, Image as ImageIcon } from 'lucide-react';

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
  const [titleText, setTitleText] = useState(initial?.title ?? '');

  return (
    <div className="editor-workspace">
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
        <div className="studio-editor-layout">
          {/* Main Album Details Column */}
          <div className="studio-editor-main">
            <div className="studio-card" style={{ padding: 24, marginBottom: 20 }}>
              <RequiredNote />
              <FormField id="album-title" label="Album title" required>
                <TextField
                  id="album-title"
                  name="title"
                  required
                  aria-required="true"
                  minLength={3}
                  maxLength={160}
                  defaultValue={initial?.title}
                  onChange={(e) => setTitleText(e.target.value)}
                  placeholder="e.g. Annual Sports Gala 2026"
                />
              </FormField>

              <FormField id="album-slug" label="Album URL slug" required>
                <AutoSlugField
                  id="album-slug"
                  name="slug"
                  defaultValue={initial?.slug ?? ''}
                  titleValue={titleText}
                  required
                />
              </FormField>

              <div style={{ marginTop: 16 }}>
                <FormField id="album-description" label="Album description">
                  <Textarea
                    id="album-description"
                    name="description"
                    rows={4}
                    maxLength={3000}
                    defaultValue={initial?.description}
                    placeholder="Provide context on this college event, participating faculty, and students..."
                  />
                </FormField>
              </div>

              <div className="editor-columns" style={{ marginTop: 16 }}>
                <FormField id="album-category" label="Album category">
                  <Select
                    id="album-category"
                    name="category"
                    defaultValue={initial?.category ?? 'other'}
                  >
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
                    defaultValue={
                      initial?.eventDate ? karachiInput(initial.eventDate).slice(0, 10) : ''
                    }
                  />
                </FormField>
              </div>
            </div>
          </div>

          {/* Right Album Settings Sidebar */}
          <div className="studio-editor-sidebar">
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
                  Album Status
                </span>
                <StudioStatusBadge state={album?.state ?? 'draft'} />
              </div>

              <p
                style={{
                  fontSize: '0.82rem',
                  color: 'var(--studio-text-subtle)',
                  lineHeight: 1.45,
                  margin: '0 0 16px',
                }}
              >
                Approve photographs and captions before publishing the album. Saving as a draft
                removes it from public view.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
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

              {status && (
                <p
                  role={failed ? 'alert' : 'status'}
                  className={failed ? 'error' : ''}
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

            {/* Release Date Card */}
            <div className="studio-card" style={{ padding: 20, marginBottom: 16 }}>
              <FormField
                id="album-release"
                label="Album publication date & time"
                hint="Pakistan time (UTC+05:00). Future release keeps it private."
              >
                <TextField
                  id="album-release"
                  name="publishedAt"
                  type="datetime-local"
                  defaultValue={karachiInput(initial?.publishedAt)}
                  aria-describedby="album-release-hint"
                />
              </FormField>

              <div style={{ marginTop: 14 }}>
                <FormField id="album-source" label="Source / approval reference">
                  <Textarea
                    id="album-source"
                    name="sourceReference"
                    rows={2}
                    maxLength={1000}
                    defaultValue={initial?.sourceReference}
                    placeholder="e.g. Media Cell event coverage confirmation"
                  />
                </FormField>
              </div>

              <div style={{ marginTop: 12 }}>
                <label className="approval-check">
                  <Checkbox
                    name="developmentOnly"
                    defaultChecked={initial?.developmentOnly ?? true}
                  />{' '}
                  Development/test album
                </label>
              </div>

              {role === 'Admin' && album && (
                <div
                  style={{
                    marginTop: 12,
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
                      onChange={(e) => setConfirmed(e.target.checked)}
                    />{' '}
                    I have confirmed this album’s title, event details and photo permissions with
                    the college. <RequiredIndicator />
                  </label>
                </div>
              )}
            </div>

            {/* Navigation & Archival */}
            <div className="studio-card" style={{ padding: 20 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {album?.state === 'published' && (
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/gallery/${album.slug}`} target="_blank" rel="noreferrer">
                      View public album ↗
                    </Link>
                  </Button>
                )}
                <Button asChild variant="outline" size="sm">
                  <Link href="/studio/gallery">Back to albums</Link>
                </Button>

                {album && album.state !== 'archived' && (
                  <Button
                    type="button"
                    variant="text"
                    disabled={busy}
                    style={{ color: 'var(--studio-error)', marginTop: 8 }}
                    onClick={async () => {
                      setBusy(true);
                      setFailed(false);
                      try {
                        const saved = await request<EditorAlbum>(
                          `/api/editor/gallery/albums/${album.id}`,
                          'DELETE',
                          { version: album.version },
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
          </div>
        </div>
      </form>
    </div>
  );
}

export function GalleryPhotoEditor({
  initial,
  albumId,
  role,
  images,
  onDone,
}: {
  initial: EditorPhoto | null;
  albumId: string;
  role: string;
  images: { id: string; alt: string }[];
  onDone?: () => void;
}) {
  const router = useRouter();
  const [photo, setPhoto] = useState(initial);
  const [status, setStatus] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [selectedAssetId, setSelectedAssetId] = useState(initial?.assetId ?? '');
  const prefix = initial?.id ?? 'new';

  return (
    <section
      className="photo-editor studio-card"
      style={{ padding: 24, position: 'relative' }}
      aria-label={initial ? `Edit photograph: ${initial.title}` : 'Add a photograph'}
    >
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
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--studio-navy)' }}>
            {initial ? `Edit: ${initial.title}` : 'Add a Photograph'}
          </h3>
          {photo && <StudioStatusBadge state={photo.state} />}
        </div>
        {onDone && (
          <button
            type="button"
            onClick={onDone}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--studio-text-subtle)',
              padding: 4,
            }}
            aria-label="Close editor"
          >
            <X size={18} />
          </button>
        )}
      </div>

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
            assetId: String(data.get('assetId') || selectedAssetId),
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
            if (onDone) setTimeout(onDone, 600);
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
        <div style={{ marginBottom: 16 }}>
          <MediaPickerModal
            images={images}
            selectedId={selectedAssetId}
            onSelect={(id, alt) => {
              setSelectedAssetId(id);
              // Auto-fill alt text if blank
              const altInput = document.getElementById(
                `photo-alt-${prefix}`,
              ) as HTMLInputElement | null;
              if (altInput && !altInput.value) {
                altInput.value = alt;
              }
            }}
            name="assetId"
            label="Approved photograph asset"
            hint="Choose an approved photo from campus archives."
          />
        </div>

        {/* Hidden / accessible fallback select */}
        <div style={{ display: 'none' }}>
          <FormField id={`photo-asset-${prefix}`} label="Approved photograph">
            <Select
              id={`photo-asset-${prefix}`}
              name="assetIdFallback"
              value={selectedAssetId}
              onChange={(e) => setSelectedAssetId(e.target.value)}
            >
              <option value="">Choose a photograph</option>
              {images.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.alt}
                </option>
              ))}
            </Select>
          </FormField>
        </div>

        <RequiredNote />
        <div className="editor-columns">
          <FormField id={`photo-title-${prefix}`} label="Photograph title" required>
            <TextField
              id={`photo-title-${prefix}`}
              name="title"
              required
              aria-required="true"
              minLength={3}
              maxLength={160}
              defaultValue={initial?.title}
              placeholder="e.g. Physics Lab Practical Demo"
            />
          </FormField>
          <FormField id={`photo-sort-${prefix}`} label="Sort order" required>
            <TextField
              id={`photo-sort-${prefix}`}
              name="sortOrder"
              type="number"
              min={0}
              max={10000}
              defaultValue={initial?.sortOrder ?? 0}
              required
              aria-required="true"
            />
          </FormField>
        </div>

        <div style={{ marginTop: 14 }}>
          <FormField id={`photo-alt-${prefix}`} label="Meaningful image alt text" required>
            <TextField
              id={`photo-alt-${prefix}`}
              name="alt"
              required
              aria-required="true"
              minLength={5}
              maxLength={500}
              defaultValue={initial?.alt}
              placeholder="Detailed description for visually impaired visitors..."
            />
          </FormField>
        </div>

        <div style={{ marginTop: 14 }}>
          <FormField id={`photo-caption-${prefix}`} label="Verified photograph caption" required>
            <Textarea
              id={`photo-caption-${prefix}`}
              name="caption"
              required
              aria-required="true"
              minLength={3}
              maxLength={500}
              defaultValue={initial?.caption}
              rows={3}
              placeholder="Official caption displayed below photo on public gallery..."
            />
          </FormField>
        </div>

        <div style={{ marginTop: 14 }}>
          <FormField id={`photo-source-${prefix}`} label="Photograph approval reference">
            <TextField
              id={`photo-source-${prefix}`}
              name="sourceReference"
              maxLength={1000}
              defaultValue={initial?.sourceReference}
              placeholder="e.g. Photo consent form on file"
            />
          </FormField>
        </div>

        <div style={{ marginTop: 12 }}>
          <label className="approval-check">
            <Checkbox name="developmentOnly" defaultChecked={initial?.developmentOnly ?? true} />{' '}
            Development/test photograph (cannot be published)
          </label>
        </div>

        {role === 'Admin' && photo && (
          <div
            style={{
              marginTop: 12,
              paddingTop: 12,
              borderTop: '1px solid var(--studio-border)',
            }}
          >
            <label className="approval-check" style={{ fontSize: '0.82rem', cursor: 'pointer' }}>
              <Checkbox checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> I
              have verified this photograph’s caption, attribution and consent.{' '}
              <RequiredIndicator />
            </label>
          </div>
        )}

        <div className="editor-actions" style={{ marginTop: 20 }}>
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
          {onDone && (
            <Button type="button" variant="outline" onClick={onDone}>
              Cancel
            </Button>
          )}
        </div>
      </form>

      {status && (
        <p
          role={failed ? 'alert' : 'status'}
          className={failed ? 'error' : ''}
          style={{
            marginTop: 12,
            fontSize: '0.82rem',
            padding: '8px 10px',
            borderRadius: 6,
            background: failed ? '#fef2f2' : '#f0fdf4',
            color: failed ? '#991b1b' : '#166534',
          }}
        >
          {status}
        </p>
      )}

      {photo && photo.state !== 'archived' && (
        <div style={{ marginTop: 12, borderTop: '1px solid var(--studio-border)', paddingTop: 10 }}>
          <Button
            type="button"
            variant="text"
            disabled={busy}
            style={{ color: 'var(--studio-error)' }}
            onClick={async () => {
              setBusy(true);
              setFailed(false);
              try {
                const saved = await request<EditorPhoto>(
                  `/api/editor/gallery/photos/${photo.id}`,
                  'DELETE',
                  { version: photo.version },
                );
                setPhoto(saved);
                setStatus('Photograph archived. Its file and metadata are retained.');
                router.refresh();
                if (onDone) setTimeout(onDone, 600);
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
        </div>
      )}
    </section>
  );
}

// --- Visual Photo Grid Manager ---
export function GalleryPhotoManager({
  photos,
  albumId,
  role,
  images,
}: {
  photos: EditorPhoto[];
  albumId: string;
  role: string;
  images: { id: string; alt: string }[];
}) {
  const [activePhoto, setActivePhoto] = useState<EditorPhoto | null | 'new'>(null);

  return (
    <section className="gallery-photo-editors" style={{ marginTop: 32 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 20,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--studio-navy)' }}>
            Photographs & Captions
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: 'var(--studio-text-subtle)' }}>
            {photos.length} photograph{photos.length === 1 ? '' : 's'} in this album.
          </p>
        </div>

        <Button type="button" onClick={() => setActivePhoto('new')} disabled={!images.length}>
          <Plus size={16} style={{ marginRight: 6 }} />
          Add photograph
        </Button>
      </div>

      {!images.length && (
        <div
          className="studio-card"
          style={{
            padding: 16,
            background: '#fffbeb',
            border: '1px solid #fde68a',
            color: '#92400e',
            fontSize: '0.85rem',
            marginBottom: 20,
          }}
        >
          No approved local photographs are available yet. Photo imports and rights/consent approval
          must be completed before selection; browser uploads are disabled by policy.
        </div>
      )}

      {/* Active Editor Drawer / Modal */}
      {activePhoto && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(21, 54, 74, 0.45)',
            backdropFilter: 'blur(3px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            overflowY: 'auto',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setActivePhoto(null);
          }}
        >
          <div
            style={{
              maxWidth: 680,
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              borderRadius: 12,
              background: '#fff',
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
            }}
          >
            <GalleryPhotoEditor
              initial={activePhoto === 'new' ? null : activePhoto}
              albumId={albumId}
              role={role}
              images={images}
              onDone={() => setActivePhoto(null)}
            />
          </div>
        </div>
      )}

      {/* Visual Photo Grid */}
      {photos.length === 0 ? (
        <div
          className="studio-card"
          style={{
            padding: 40,
            textAlign: 'center',
            color: 'var(--studio-text-subtle)',
          }}
        >
          <ImageIcon size={40} style={{ margin: '0 auto 12px', opacity: 0.4 }} />
          <h4 style={{ margin: '0 0 6px', color: 'var(--studio-navy)' }}>
            No photographs added yet
          </h4>
          <p style={{ margin: 0, fontSize: '0.85rem' }}>
            Click &ldquo;Add photograph&rdquo; above to attach approved images and captions to this
            album.
          </p>
        </div>
      ) : (
        <div className="studio-photo-grid">
          {photos.map((photo) => (
            <div
              key={photo.id}
              className="studio-photo-card"
              style={{
                border: '1px solid var(--studio-border)',
                borderRadius: 8,
                background: '#fff',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                transition: 'box-shadow 0.15s ease',
              }}
            >
              <div
                style={{
                  height: 180,
                  position: 'relative',
                  background: '#f1f5f9',
                  overflow: 'hidden',
                }}
              >
                {photo.assetId ? (
                  <Image
                    src={`/api/media/${photo.assetId}/optimized?w=360&q=75`}
                    alt={photo.alt}
                    width={360}
                    height={180}
                    unoptimized
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      height: '100%',
                      color: 'var(--studio-text-subtle)',
                    }}
                  >
                    No asset
                  </div>
                )}
                <div
                  style={{
                    position: 'absolute',
                    top: 8,
                    left: 8,
                    background: 'rgba(21, 54, 74, 0.85)',
                    color: '#fff',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    padding: '2px 6px',
                    borderRadius: 4,
                  }}
                >
                  Order #{photo.sortOrder}
                </div>
                <div style={{ position: 'absolute', top: 8, right: 8 }}>
                  <StudioStatusBadge state={photo.state} />
                </div>
              </div>

              <div style={{ padding: 14, flex: 1, display: 'flex', flexDirection: 'column' }}>
                <h4
                  style={{
                    margin: '0 0 6px',
                    fontSize: '0.92rem',
                    color: 'var(--studio-navy)',
                    fontWeight: 600,
                  }}
                >
                  {photo.title}
                </h4>
                <p
                  style={{
                    margin: '0 0 8px',
                    fontSize: '0.78rem',
                    color: 'var(--studio-text-subtle)',
                    lineHeight: 1.4,
                    flex: 1,
                  }}
                >
                  {photo.caption || 'No caption provided.'}
                </p>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginTop: 10,
                    paddingTop: 10,
                    borderTop: '1px solid var(--studio-border)',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.72rem',
                      color: 'var(--studio-text-muted)',
                      textOverflow: 'ellipsis',
                      overflow: 'hidden',
                      whiteSpace: 'nowrap',
                      maxWidth: 160,
                    }}
                    title={photo.alt}
                  >
                    Alt: {photo.alt}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setActivePhoto(photo)}
                  >
                    <Edit2 size={13} style={{ marginRight: 4 }} />
                    Edit
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
