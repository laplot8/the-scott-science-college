import { beforeAll, afterAll, describe, it, expect, vi } from 'vitest';
import { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import * as database from '@/lib/db/connection';
import * as environment from '@/lib/env';
import { allModels, AssetRecord, GalleryAlbum, GalleryItem } from '@/models';
import { approvedImage, approvedMediaFile } from '@/repositories/media';
import { getGalleryHub } from '@/repositories/gallery';
import {
  galleryAlbumDraftSchema,
  galleryAlbumMutationSchema,
  galleryItemDraftSchema,
  galleryItemMutationSchema,
  galleryQuerySchema,
} from '@/lib/content/gallery';
import {
  createAlbum,
  updateAlbum,
  createPhoto,
  updatePhoto,
  archiveGallery,
} from '@/services/gallery-editor';
import { createNewsDraft, mutateNews } from '@/services/news-editor';
import { newsDraftSchema, newsMutationSchema } from '@/lib/content/news';
import { getNewsArticle, relatedNews } from '@/repositories/news';
import { GET as galleryEndpoint } from '@/app/api/gallery/route';
import { localImageFixture } from '../fixtures/media';
import { mkdir, copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';
process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/scott_article_gallery_test_${Date.now()}`;
const admin = { _id: new Types.ObjectId(), role: 'Admin' };
const editor = { _id: new Types.ObjectId(), role: 'Editor' };
const approved = {
  rightsStatus: 'approved',
  approvedBy: admin._id,
  consentRequired: true,
  consentApproved: true,
};
const source = 'Synthetic isolated fixture approval only';
const past = new Date(Date.now() - 60000).toISOString();
describe('article media and Gallery publication', () => {
  beforeAll(async () => {
    await connectDb();
    for (const model of Object.values(allModels)) await model.createIndexes();
  });
  afterAll(async () => {
    await (await connectDb()).disconnect();
  });
  it('reads a configured persistent mount while retaining consent and byte approval checks', async () => {
    const fixture = await localImageFixture(78);
    const mount = resolve('.local', `media-mount-regression-${Date.now()}`);
    const mountedFilename = `mount-only-${Date.now()}.png`;
    await mkdir(mount, { recursive: true });
    await copyFile(resolve('.local/media', fixture.filename), resolve(mount, mountedFilename));
    const configured = environment.env();
    const override = vi
      .spyOn(environment, 'env')
      .mockReturnValue({ ...configured, MEDIA_ROOT: mount });
    try {
      // This filename exists only in the mount, so the default folder cannot
      // accidentally make the regression pass.
      const asset = await AssetRecord.create({
        ...fixture,
        filename: mountedFilename,
        ...approved,
      });
      expect((await approvedImage(asset._id))?.src).toBe(`/api/media/${asset._id}`);
      expect((await approvedMediaFile(String(asset._id)))?.bytes.length).toBeGreaterThan(0);
      asset.consentApproved = false;
      await asset.save();
      expect(await approvedMediaFile(String(asset._id))).toBeNull();
    } finally {
      override.mockRestore();
    }
  });
  it('serves only real approved local bytes and requires consent, credit and a matching hash', async () => {
    const asset = await AssetRecord.create({ ...(await localImageFixture(1)), ...approved });
    expect((await approvedImage(asset._id))?.src).toBe(`/api/media/${asset._id}`);
    expect((await approvedMediaFile(asset._id.toString()))?.bytes.length).toBeGreaterThan(0);
    asset.consentApproved = false;
    await asset.save();
    expect(await approvedImage(asset._id)).toBeUndefined();
    expect(await approvedMediaFile(asset._id.toString())).toBeNull();
    asset.consentApproved = true;
    asset.credit = '';
    await asset.save();
    expect(await approvedImage(asset._id)).toBeUndefined();
    asset.credit = 'Synthetic fixture';
    asset.sha256 = 'f'.repeat(64);
    await asset.save();
    expect(await approvedImage(asset._id)).toBeUndefined();
  });
  it('approves photo captions and albums, rejects conflicts/duplicates, and hides future/draft/archived collections', async () => {
    const asset = await AssetRecord.create({ ...(await localImageFixture(2)), ...approved });
    const album = await createAlbum(
      galleryAlbumDraftSchema.parse({
        title: 'Synthetic approved album',
        slug: 'synthetic-album',
        category: 'events',
        sourceReference: source,
        developmentOnly: false,
        publishedAt: past,
      }),
    );
    const { id, version, state, ...fields } = album;
    void state;
    await expect(
      updateAlbum(
        id,
        galleryAlbumMutationSchema.parse({
          ...fields,
          version,
          action: 'publish',
          confirmAccuracy: true,
        }),
        admin,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    const photo = await createPhoto(
      id,
      galleryItemDraftSchema.parse({
        title: 'Synthetic geometry photograph',
        assetId: asset._id.toString(),
        alt: 'Synthetic geometry, not a college photograph',
        caption: 'A synthetic geometry test fixture.',
        sourceReference: source,
        developmentOnly: false,
      }),
    );
    const {
      id: photoId,
      version: photoVersion,
      state: photoState,
      albumId,
      ...photoFields
    } = photo;
    void photoState;
    void albumId;
    const publishPhoto = galleryItemMutationSchema.parse({
      ...photoFields,
      version: photoVersion,
      action: 'publish',
      confirmAccuracy: true,
    });
    await expect(updatePhoto(photoId, publishPhoto, editor)).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
    const ready = await updatePhoto(photoId, publishPhoto, admin);
    await expect(createPhoto(id, galleryItemDraftSchema.parse(photoFields))).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    const publicAlbum = await updateAlbum(
      id,
      galleryAlbumMutationSchema.parse({
        ...fields,
        version,
        action: 'publish',
        confirmAccuracy: true,
      }),
      admin,
    );
    let hub = await getGalleryHub(galleryQuerySchema.parse({ category: 'events' }));
    expect(hub.total).toBe(1);
    expect(hub.items[0].caption).toBe(photoFields.caption);
    const searched = await getGalleryHub(
      galleryQuerySchema.parse({
        q: hub.albums[0].title.slice(0, 5).toUpperCase(),
        category: 'events',
      }),
    );
    expect(searched.total).toBe(1);
    expect(searched.matchingAlbums).toHaveLength(1);
    expect(
      (await getGalleryHub(galleryQuerySchema.parse({ q: 'not-an-approved-album' }))).total,
    ).toBe(0);
    expect(JSON.stringify(hub)).not.toContain(source);
    await expect(
      updateAlbum(
        id,
        galleryAlbumMutationSchema.parse({ ...fields, version, action: 'save-draft' }),
        admin,
      ),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    const { id: pid, version: pv, state: ps, ...pf } = publicAlbum;
    void ps;
    await updateAlbum(
      pid,
      galleryAlbumMutationSchema.parse({
        ...pf,
        version: pv,
        publishedAt: new Date(Date.now() + 86400000).toISOString(),
        action: 'publish',
        confirmAccuracy: true,
      }),
      admin,
    );
    hub = await getGalleryHub(galleryQuerySchema.parse({}));
    expect(hub.total).toBe(0);
    await archiveGallery('photo', photoId, ready.version);
    expect(await GalleryItem.exists({ _id: photoId })).toBeTruthy();
    expect(await GalleryAlbum.exists({ _id: id })).toBeTruthy();
  });
  it('resolves approved rich media, hides invalid links and returns only approved related articles', async () => {
    const asset = await AssetRecord.create({ ...(await localImageFixture(3)), ...approved });
    const draft = await createNewsDraft(
      newsDraftSchema.parse({
        title: 'Synthetic rich story',
        slug: 'synthetic-rich',
        excerpt: 'Synthetic rich-content fixture.',
        richBody: [
          { type: 'heading', level: 2, text: 'Verified test section' },
          { type: 'paragraph', text: '<script>never executed</script>' },
          { type: 'image', assetId: asset._id.toString(), caption: 'Synthetic test graphic.' },
        ],
        sourceReference: source,
        publishedAt: past,
        developmentOnly: false,
        authorLabel: 'Synthetic author',
      }),
    );
    const { id, version, state, needsVerification, scheduled, ...fields } = draft;
    void state;
    void needsVerification;
    void scheduled;
    await mutateNews(
      id,
      newsMutationSchema.parse({ ...fields, version, action: 'publish', confirmAccuracy: true }),
      admin,
    );
    const article = await getNewsArticle(draft.slug);
    expect(article?.blocks).toHaveLength(3);
    expect(article?.authorLabel).toBe('Synthetic author');
    expect(article?.modified).toBeTruthy();
    expect(await getNewsArticle('bad/slug')).toBeNull();
    expect(await relatedNews(draft.slug)).toEqual([]);
    asset.consentApproved = false;
    await asset.save();
    expect((await getNewsArticle(draft.slug))?.blocks).toHaveLength(2);
  });
  it('returns a safe retryable Gallery API error during database failure', async () => {
    const fail = vi
      .spyOn(database, 'connectDb')
      .mockRejectedValueOnce(new Error('DATABASE_UNAVAILABLE'));
    try {
      const response = await galleryEndpoint(new Request('http://localhost:3000/api/gallery'));
      expect(response.status).toBe(503);
      expect((await response.json()).error.code).toBe('DATABASE_UNAVAILABLE');
    } finally {
      fail.mockRestore();
    }
  });
});
