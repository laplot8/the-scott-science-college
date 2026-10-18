import 'server-only';
import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import { GalleryAlbum, GalleryItem } from '@/models';
import { connectDb } from '@/lib/db/connection';
import { AppError } from '@/lib/errors';
import {
  galleryAlbumDraftSchema,
  type GalleryAlbumDraft,
  type GalleryAlbumMutation,
  type GalleryItemDraft,
  type GalleryItemMutation,
} from '@/lib/content/gallery';
import { publicFilter } from '@/repositories/editorial';
import { approvedImage } from '@/repositories/media';
type Actor = { _id: Types.ObjectId; role: string };
const text = (value: unknown) => (typeof value === 'string' ? value : '');
const date = (value: unknown) =>
  value instanceof Date && !Number.isNaN(value.getTime()) ? value.toISOString() : null;
export function editorAlbumDto(doc: InstanceType<typeof GalleryAlbum>) {
  return {
    id: doc._id.toString(),
    version: doc.__v,
    state: doc.state ?? 'draft',
    ...({
      title: doc.title,
      slug: doc.slug,
      description: text(doc.get('description')),
      category:
        galleryAlbumDraftSchema.shape.category.safeParse(doc.get('category')).data ?? 'other',
      eventDate: date(doc.get('eventDate')),
      sourceReference: text(doc.get('sourceReference')),
      developmentOnly: doc.developmentOnly ?? true,
      publishedAt: date(doc.publishedAt),
    } satisfies GalleryAlbumDraft),
  };
}
export function editorPhotoDto(doc: InstanceType<typeof GalleryItem>) {
  return {
    id: doc._id.toString(),
    version: doc.__v,
    state: doc.state ?? 'draft',
    albumId: String(doc.get('albumId')),
    ...({
      title: doc.title,
      assetId: String(doc.get('assetId')),
      alt: text(doc.get('alt')),
      caption: text(doc.get('caption')),
      sortOrder: doc.get('sortOrder') ?? 0,
      sourceReference: text(doc.get('sourceReference')),
      developmentOnly: doc.developmentOnly ?? true,
    } satisfies GalleryItemDraft),
  };
}
export type EditorAlbum = ReturnType<typeof editorAlbumDto>;
export type EditorPhoto = ReturnType<typeof editorPhotoDto>;
function assign(doc: InstanceType<typeof GalleryAlbum>, fields: Record<string, unknown>) {
  for (const [key, value] of Object.entries(fields)) doc.set(key, value);
}
async function save(doc: InstanceType<typeof GalleryAlbum>) {
  try {
    await doc.save();
  } catch (error) {
    if (error instanceof Error && error.name === 'VersionError')
      throw new AppError(
        'CONFLICT',
        409,
        'Another editor changed this record. Reload before saving.',
      );
    if (typeof error === 'object' && error && 'code' in error && error.code === 11000)
      throw new AppError('CONFLICT', 409, 'This album slug or album photograph already exists.');
    throw error;
  }
}
function approval(
  doc: InstanceType<typeof GalleryAlbum>,
  data: {
    action: string;
    confirmAccuracy: boolean;
    developmentOnly: boolean;
    sourceReference: string;
  },
  actor: Actor,
) {
  if (data.action !== 'save-draft' && !data.sourceReference)
    throw new AppError(
      'VALIDATION_ERROR',
      422,
      'A caption/event approval reference is required for review.',
    );
  if (
    data.action === 'publish' &&
    (actor.role !== 'Admin' || !data.confirmAccuracy || data.developmentOnly)
  )
    throw new AppError(
      actor.role !== 'Admin' ? 'FORBIDDEN' : 'VALIDATION_ERROR',
      actor.role !== 'Admin' ? 403 : 422,
      'Publication requires administrator confirmation and genuine, approved content.',
    );
  doc.state =
    data.action === 'publish' ? 'published' : data.action === 'send-review' ? 'review' : 'draft';
  doc.needsVerification = data.action !== 'publish';
  doc.approvedAt = data.action === 'publish' ? new Date() : undefined;
  doc.approvedBy = data.action === 'publish' ? actor._id : undefined;
}
function version(doc: InstanceType<typeof GalleryAlbum>, expected: number) {
  if (doc.__v !== expected)
    throw new AppError(
      'CONFLICT',
      409,
      'Another editor changed this record. Reload before saving.',
    );
}
export async function createAlbum(data: GalleryAlbumDraft) {
  await connectDb();
  const doc = new GalleryAlbum();
  assign(doc, data);
  await save(doc);
  return editorAlbumDto(doc);
}
export async function updateAlbum(id: string, data: GalleryAlbumMutation, actor: Actor) {
  await connectDb();
  const doc = await GalleryAlbum.findById(id);
  if (!doc) throw new AppError('NOT_FOUND', 404, 'Album not found.');
  version(doc, data.version);
  if (data.action === 'publish') {
    if (!data.publishedAt) throw new AppError('VALIDATION_ERROR', 422, 'Set a publication date.');
    const photos = await GalleryItem.find({
      ...publicFilter,
      albumId: doc._id,
      sourceReference: { $type: 'string', $ne: '' },
    });
    let ready = false;
    for (const photo of photos)
      if (await approvedImage(photo.get('assetId'))) {
        ready = true;
        break;
      }
    if (!ready)
      throw new AppError(
        'VALIDATION_ERROR',
        422,
        'Add and approve at least one photograph before publishing the album.',
      );
  }
  const { version: revision, action, confirmAccuracy, ...fields } = data;
  void revision;
  void action;
  void confirmAccuracy;
  assign(doc, fields);
  approval(doc, data, actor);
  doc.increment();
  await save(doc);
  return editorAlbumDto(doc);
}
export async function createPhoto(albumId: string, data: GalleryItemDraft) {
  await connectDb();
  if (!(await GalleryAlbum.exists({ _id: albumId })))
    throw new AppError('NOT_FOUND', 404, 'Album not found.');
  if (!(await approvedImage(data.assetId)))
    throw new AppError('VALIDATION_ERROR', 422, 'Choose an approved, available local photograph.');
  const doc = new GalleryItem({ slug: `photo-${randomUUID()}` });
  assign(doc, { ...data, albumId });
  await save(doc);
  return editorPhotoDto(doc);
}
export async function updatePhoto(id: string, data: GalleryItemMutation, actor: Actor) {
  await connectDb();
  const doc = await GalleryItem.findById(id);
  if (!doc) throw new AppError('NOT_FOUND', 404, 'Photograph not found.');
  version(doc, data.version);
  if (!(await approvedImage(data.assetId)))
    throw new AppError('VALIDATION_ERROR', 422, 'Choose an approved, available local photograph.');
  const { version: revision, action, confirmAccuracy, ...fields } = data;
  void revision;
  void action;
  void confirmAccuracy;
  assign(doc, fields);
  approval(doc, data, actor);
  doc.publishedAt = data.action === 'publish' ? new Date() : undefined;
  doc.increment();
  await save(doc);
  return editorPhotoDto(doc);
}
export async function archiveGallery(kind: 'album' | 'photo', id: string, revision: number) {
  await connectDb();
  const model = kind === 'album' ? GalleryAlbum : GalleryItem;
  const doc = await model.findById(id);
  if (!doc) throw new AppError('NOT_FOUND', 404, 'Gallery record not found.');
  version(doc, revision);
  doc.state = 'archived';
  doc.increment();
  await save(doc);
  return kind === 'album' ? editorAlbumDto(doc) : editorPhotoDto(doc);
}
