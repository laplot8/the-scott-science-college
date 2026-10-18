import 'server-only';
import {
  NewsArticle,
  NewsCategory,
  Notice,
  GalleryAlbum,
  GalleryItem,
  Program,
  FacultyProfile,
  Vacancy,
} from '@/models';
export const editorialModels = {
  news: NewsArticle,
  categories: NewsCategory,
  notices: Notice,
  albums: GalleryAlbum,
  gallery: GalleryItem,
  programs: Program,
  faculty: FacultyProfile,
  vacancies: Vacancy,
};
export const publicFilter = {
  state: 'published',
  needsVerification: false,
  developmentOnly: false,
  approvedAt: { $type: 'date' },
  approvedBy: { $type: 'objectId' },
} as const;
export async function publicNews(limit = 6) {
  return NewsArticle.find({
    ...publicFilter,
    publishedAt: { $lte: new Date() },
    $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
  })
    .select('title slug excerpt publishedAt')
    .sort({ publishedAt: -1, _id: -1 })
    .limit(limit)
    .lean();
}
