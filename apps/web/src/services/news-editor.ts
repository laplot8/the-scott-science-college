import 'server-only';
import { Types } from 'mongoose';
import { NewsArticle, NewsCategory, AssetRecord } from '@/models';
import { AppError } from '@/lib/errors';
import { connectDb } from '@/lib/db/connection';
import { newsDraftSchema, type NewsDraft, type NewsMutation } from '@/lib/content/news';
import { approvedImage } from '@/repositories/public-site';
import { publicCategories } from '@/repositories/news';
import { richText } from '@/lib/content/rich-content';
import { richMediaApproved } from '@/repositories/rich-content';
type Actor = { _id: Types.ObjectId; role: string };
export function editorNewsDto(doc: InstanceType<typeof NewsArticle>) {
  return {
    id: doc._id.toString(),
    version: doc.__v,
    state: doc.state ?? 'draft',
    needsVerification: doc.needsVerification,
    scheduled: !!doc.publishedAt && doc.publishedAt.getTime() > Date.now(),
    ...newsDraftSchema.parse({
      title: doc.title,
      slug: doc.slug,
      excerpt: doc.get('excerpt') ?? '',
      body: doc.get('body') ?? '',
      richBody: doc.get('richBody') ?? [],
      authorLabel: doc.get('authorLabel') ?? '',
      authorKind: doc.get('authorKind') ?? 'Person',
      newsType: doc.get('newsType') ?? 'college-news',
      categoryId: doc.get('categoryId')?.toString() ?? '',
      assetId: doc.get('assetId')?.toString() ?? '',
      imageCaption: doc.get('imageCaption') ?? '',
      sourceReference: doc.get('sourceReference') ?? '',
      featured: doc.get('featured') ?? false,
      pinned: doc.get('pinned') ?? false,
      developmentOnly: doc.developmentOnly ?? true,
      publishedAt: doc.publishedAt?.toISOString() ?? null,
      expiresAt: doc.get('expiresAt')?.toISOString() ?? null,
    }),
  };
}
export type EditorNews = ReturnType<typeof editorNewsDto>;
function assign(doc: InstanceType<typeof NewsArticle>, data: NewsDraft) {
  for (const [key, value] of Object.entries(data))
    doc.set(key, ['assetId', 'categoryId'].includes(key) && !value ? undefined : value);
  // Indexed text and visible rich content remain in sync. It is still escaped.
  if (data.richBody.length) doc.set('body', richText(data.richBody));
}
function mutationError(error: unknown): never {
  if (error instanceof Error && error.name === 'VersionError')
    throw new AppError(
      'CONFLICT',
      409,
      'Another editor changed this article. Reload it before saving again.',
    );
  if (typeof error === 'object' && error && 'code' in error && error.code === 11000)
    throw new AppError('CONFLICT', 409, 'This URL slug already exists. Choose a different slug.');
  throw error;
}
export async function createNewsDraft(data: NewsDraft) {
  await connectDb();
  const doc = new NewsArticle();
  assign(doc, data);
  doc.set('contentUpdatedAt', new Date());
  try {
    await doc.save();
    return editorNewsDto(doc);
  } catch (error) {
    mutationError(error);
  }
}
export async function mutateNews(id: string, data: NewsMutation, actor: Actor) {
  await connectDb();
  const doc = await NewsArticle.findById(id);
  if (!doc) throw new AppError('NOT_FOUND', 404, 'This article could not be found.');
  if (doc.__v !== data.version)
    throw new AppError(
      'CONFLICT',
      409,
      'Another editor changed this article. Reload it before saving again.',
    );
  if (
    data.expiresAt &&
    (!data.publishedAt || Date.parse(data.expiresAt) <= Date.parse(data.publishedAt))
  )
    throw new AppError('VALIDATION_ERROR', 422, 'Expiry must be after the publication date.');
  if (data.categoryId && !(await NewsCategory.exists({ _id: data.categoryId })))
    throw new AppError('VALIDATION_ERROR', 422, 'Choose an existing category.');
  if (data.assetId && !(await AssetRecord.exists({ _id: data.assetId })))
    throw new AppError('VALIDATION_ERROR', 422, 'Choose an existing cover image.');
  if (
    data.action !== 'save-draft' &&
    ((!data.body && !data.richBody.length) || !data.excerpt || !data.sourceReference)
  )
    throw new AppError(
      'VALIDATION_ERROR',
      422,
      'Review requires an excerpt, article text and source or approval reference.',
    );
  if (data.action === 'publish') {
    if (actor.role !== 'Admin')
      throw new AppError('FORBIDDEN', 403, 'Administrator approval is required.');
    if (!data.confirmAccuracy || data.developmentOnly || !data.publishedAt)
      throw new AppError(
        'VALIDATION_ERROR',
        422,
        'Confirm factual accuracy, use genuine content and set a publication date.',
      );
    if (data.assetId && !(await approvedImage(data.assetId)))
      throw new AppError(
        'VALIDATION_ERROR',
        422,
        'The cover image needs rights, consent and alt-text approval.',
      );
    if (!(await richMediaApproved(data.richBody)))
      throw new AppError(
        'VALIDATION_ERROR',
        422,
        'Every embedded image/video needs approved local media and any required captions.',
      );
    if (
      data.categoryId &&
      !(await publicCategories()).some((v) => v._id.toString() === data.categoryId)
    )
      throw new AppError('VALIDATION_ERROR', 422, 'The category must be approved and published.');
  }
  const { version, action, confirmAccuracy, ...draft } = data;
  void version;
  void confirmAccuracy;
  const previous = editorNewsDto(doc);
  const comparable = {
    ...draft,
    body: draft.richBody.length ? richText(draft.richBody) : draft.body,
  };
  if (
    [
      'title',
      'excerpt',
      'body',
      'richBody',
      'authorLabel',
      'authorKind',
      'assetId',
      'imageCaption',
    ].some(
      (key) =>
        JSON.stringify(previous[key as keyof typeof previous]) !==
        JSON.stringify(comparable[key as keyof typeof comparable]),
    )
  )
    doc.set('contentUpdatedAt', new Date());
  assign(doc, draft);
  doc.state = action === 'publish' ? 'published' : action === 'send-review' ? 'review' : 'draft';
  doc.needsVerification = action !== 'publish';
  doc.approvedAt = action === 'publish' ? new Date() : undefined;
  doc.approvedBy = action === 'publish' ? actor._id : undefined;
  doc.increment();
  try {
    await doc.save();
    return editorNewsDto(doc);
  } catch (error) {
    mutationError(error);
  }
}
export async function archiveNews(id: string, version: number) {
  await connectDb();
  const doc = await NewsArticle.findById(id);
  if (!doc) throw new AppError('NOT_FOUND', 404, 'This article could not be found.');
  if (doc.__v !== version)
    throw new AppError(
      'CONFLICT',
      409,
      'Another editor changed this article. Reload it before archiving.',
    );
  doc.state = 'archived';
  doc.increment();
  try {
    await doc.save();
    return editorNewsDto(doc);
  } catch (error) {
    mutationError(error);
  }
}
