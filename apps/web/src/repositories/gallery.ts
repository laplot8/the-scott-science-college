import 'server-only';
import { cache } from 'react';
import { connectDb } from '@/lib/db/connection';
import { GalleryAlbum, GalleryItem, AssetRecord } from '@/models';
import { publicFilter } from './editorial';
import { approvedImage, type ApprovedImage } from './media';
import {
  galleryCategories,
  galleryTitleSchema,
  galleryCaptionSchema,
  type GalleryQuery,
} from '@/lib/content/gallery';
export type GalleryPhoto = {
  id: string;
  title: string;
  caption: string;
  albumTitle: string;
  albumSlug: string;
  category: keyof typeof galleryCategories;
  date?: string;
  image: ApprovedImage;
};
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const effective = () => ({
  ...publicFilter,
  publishedAt: { $lte: new Date() },
  sourceReference: { $type: 'string', $ne: '' },
});
const loadGallery = cache(async () => {
  await connectDb();
  const albums = await GalleryAlbum.find(effective())
    .sort({ eventDate: -1, title: 1, _id: 1 })
    .limit(100);
  const records = await GalleryItem.find({
    ...effective(),
    albumId: { $in: albums.map((v) => v._id) },
  })
    .sort({ sortOrder: 1, _id: 1 })
    .limit(1000);
  const assets = await AssetRecord.find({
    _id: { $in: records.map((v) => v.get('assetId')) },
  }).select('sha256');
  const fingerprints = new Map(assets.map((v) => [v._id.toString(), v.sha256]));
  const seen = new Set<string>();
  const photos: GalleryPhoto[] = [];
  for (const album of albums) {
    if (!galleryTitleSchema.safeParse(album.title).success) continue;
    const category = album.get('category') as keyof typeof galleryCategories;
    for (const record of records.filter((v) => String(v.get('albumId')) === album._id.toString())) {
      if (
        !galleryTitleSchema.safeParse(record.title).success ||
        !galleryCaptionSchema.safeParse(record.get('caption')).success ||
        text(record.get('alt')).length < 5
      )
        continue;
      const fingerprint = fingerprints.get(String(record.get('assetId')));
      if (!fingerprint || seen.has(fingerprint)) continue;
      const image = await approvedImage(record.get('assetId'));
      if (!image) continue;
      seen.add(fingerprint);
      photos.push({
        id: record._id.toString(),
        title: record.title,
        caption: text(record.get('caption')),
        albumTitle: album.title,
        albumSlug: album.slug,
        category: category in galleryCategories ? category : 'other',
        date:
          album.get('eventDate') instanceof Date
            ? (album.get('eventDate').toISOString() as string)
            : undefined,
        image: { ...image, alt: text(record.get('alt')) },
      });
    }
  }
  const publicAlbums = albums.flatMap((album) => {
    const images = photos.filter((v) => v.albumSlug === album.slug);
    return images.length
      ? [
          {
            title: album.title,
            updatedAt: album.updatedAt?.toISOString(),
            slug: album.slug,
            description: text(album.get('description')),
            category: images[0].category,
            date: images[0].date,
            count: images.length,
            image: images[0].image,
          },
        ]
      : [];
  });
  return { photos, albums: publicAlbums };
});
export async function getGalleryHub(query: GalleryQuery) {
  const data = await loadGallery();
  const words = query.q.normalize('NFKC').toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const filtered = data.photos.filter(
    (v) =>
      (!query.category || v.category === query.category) &&
      (!query.album || v.albumSlug === query.album) &&
      words.every((word) =>
        `${v.albumTitle} ${v.title} ${v.caption}`
          .normalize('NFKC')
          .toLocaleLowerCase()
          .includes(word),
      ),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / query.limit));
  const page = Math.min(query.page, pages);
  return {
    items: filtered.slice((page - 1) * query.limit, page * query.limit),
    total: filtered.length,
    pages,
    page,
    limit: query.limit,
    albums: data.albums,
    matchingAlbums: data.albums.filter((album) =>
      filtered.some((photo) => photo.albumSlug === album.slug),
    ),
    categories: Object.entries(galleryCategories)
      .filter(([value]) => data.photos.some((v) => v.category === value))
      .map(([value, label]) => ({ value, label })),
  };
}
export const getGalleryAlbum = cache(async (slug: string) => {
  const data = await loadGallery();
  const album = data.albums.find((v) => v.slug === slug);
  return album ? { ...album, photos: data.photos.filter((v) => v.albumSlug === slug) } : null;
});
