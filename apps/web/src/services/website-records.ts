import 'server-only';
import { Types } from 'mongoose';
import { z } from '@/lib/validation/runtime';
import { connectDb } from '@/lib/db/connection';
import { AppError } from '@/lib/errors';
import { WebsiteRecord } from '@/models/website-record';
import {
  websiteSchemas,
  websiteMutationSchema,
  type WebsiteKind,
} from '@/lib/content/website-records';
type Actor = { _id: Types.ObjectId; role: string };
export function websiteDto(row: InstanceType<typeof WebsiteRecord>) {
  return {
    id: String(row._id),
    kind: row.kind as WebsiteKind,
    version: row.version,
    state: row.state,
    updatedAt: row.updatedAt.toISOString(),
    updatedBy: String(row.updatedBy),
    content: websiteSchemas[row.kind as WebsiteKind].parse(row.content),
  };
}
export async function createWebsiteRecord(kind: WebsiteKind, raw: unknown, actor: Actor) {
  await connectDb();
  const content = websiteSchemas[kind].parse(raw);
  if ((kind === 'privacy' || kind === 'terms') && content.slug !== kind)
    throw new AppError('VALIDATION_ERROR', 422, 'The document kind and fixed URL must match.');
  try {
    return websiteDto(
      await WebsiteRecord.create({
        kind,
        slug: content.slug,
        content,
        updatedBy: actor._id,
        history: [
          {
            version: 0,
            action: 'create',
            actorId: actor._id,
            at: new Date(),
            content,
            state: 'draft',
          },
        ],
      }),
    );
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000)
      throw new AppError('CONFLICT', 409, 'This content URL already exists.');
    throw error;
  }
}
export async function mutateWebsiteRecord(
  kind: WebsiteKind,
  id: string,
  raw: z.infer<typeof websiteMutationSchema>,
  actor: Actor,
) {
  await connectDb();
  if (!Types.ObjectId.isValid(id)) throw new AppError('NOT_FOUND', 404, 'Content not found.');
  const input = websiteMutationSchema.parse(raw),
    row = await WebsiteRecord.findOne({ _id: id, kind }).select('+history');
  if (!row) throw new AppError('NOT_FOUND', 404, 'Content not found.');
  if (row.version !== input.version)
    throw new AppError(
      'CONFLICT',
      409,
      'Another editor changed this record. Reload before saving.',
    );
  if (row.history.length >= 200)
    throw new AppError(
      'CONFLICT',
      409,
      'Revision history is full. Ask an authorized operator to preserve it before further changes.',
    );
  const previous =
    input.action === 'restore' ? row.history.find((h) => h.version === input.revision) : null;
  if (input.action === 'restore' && !previous)
    throw new AppError('NOT_FOUND', 404, 'Revision not found.');
  const content = websiteSchemas[kind].parse(
    input.action === 'archive' ? row.content : (previous?.content ?? input.content),
  );
  if ((kind === 'privacy' || kind === 'terms') && content.slug !== kind)
    throw new AppError('VALIDATION_ERROR', 422, 'The document kind and fixed URL must match.');
  if (input.action === 'publish') {
    if (actor.role !== 'Admin')
      throw new AppError('FORBIDDEN', 403, 'Website administrator approval is required.');
    if (
      kind === 'privacy' &&
      'institutionalReviewConfirmed' in content &&
      (!content.institutionalReviewConfirmed ||
        !content.collectionMappingConfirmed ||
        !content.retentionConfirmed ||
        !content.processorsConfirmed ||
        !content.minorsConfirmed ||
        !content.contactConfirmed ||
        !content.retentionPolicy ||
        !content.processorRegister ||
        !content.privacyContact ||
        !content.minorPolicy ||
        !content.reviewReference)
    )
      throw new AppError(
        'VERIFICATION_REQUIRED',
        422,
        'Institutional legal review, actual collection mapping, retention, processors, guardian policy and contact signoff are required.',
      );
    if (
      kind === 'terms' &&
      'institutionalReviewConfirmed' in content &&
      (!content.institutionalReviewConfirmed ||
        !content.intellectualPropertyConfirmed ||
        !content.submissionConductConfirmed ||
        !content.externalLinksConfirmed ||
        !content.rightsPolicy ||
        !content.reviewReference)
    )
      throw new AppError(
        'VERIFICATION_REQUIRED',
        422,
        'Institutional legal/management, intellectual property, submission conduct and external-link review are required.',
      );
    if (
      !input.confirmAccuracy ||
      content.developmentOnly ||
      !content.sourceReference ||
      !content.publishedAt ||
      (content.expiresAt &&
        Date.parse(content.expiresAt) <= Math.max(Date.now(), Date.parse(content.publishedAt)))
    )
      throw new AppError(
        'VALIDATION_ERROR',
        422,
        'Confirm current institutional accuracy, genuine content, source approval and valid publication dates.',
      );
  }
  const state =
    input.action === 'publish'
      ? 'published'
      : input.action === 'send-review'
        ? 'review'
        : input.action === 'archive'
          ? 'archived'
          : 'draft';
  try {
    const saved = await WebsiteRecord.findOneAndUpdate(
      { _id: row._id, version: input.version },
      {
        $set: {
          slug: content.slug,
          content,
          state,
          needsVerification: state !== 'published',
          approvedAt: state === 'published' ? new Date() : null,
          approvedBy: state === 'published' ? actor._id : null,
          updatedBy: actor._id,
        },
        $inc: { version: 1 },
        $push: {
          history: {
            version: input.version + 1,
            action: input.action,
            actorId: actor._id,
            at: new Date(),
            content,
            state,
          },
        },
      },
      { returnDocument: 'after', runValidators: true },
    );
    if (!saved)
      throw new AppError(
        'CONFLICT',
        409,
        'Another editor changed this record. Reload before saving.',
      );
    return websiteDto(saved);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000)
      throw new AppError('CONFLICT', 409, 'This content URL already exists.');
    throw error;
  }
}
