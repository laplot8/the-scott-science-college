import 'server-only';
import type { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import { AppError } from '@/lib/errors';
import {
  directorySchemas,
  type DirectoryKind,
  type DirectoryMutation,
} from '@/lib/content/directory';
import { directoryModels, directoryFields } from '@/repositories/directory';
import { approvedImage } from '@/repositories/media';
type RecordDoc =
  InstanceType<typeof directoryModels.faculty> | InstanceType<typeof directoryModels.vacancies>;
export function editorDirectoryDto(kind: DirectoryKind, doc: RecordDoc) {
  return {
    id: String(doc._id),
    version: doc.__v,
    state: doc.state ?? 'draft',
    kind,
    content: directoryFields(kind, doc),
  };
}
export type EditorDirectory = ReturnType<typeof editorDirectoryDto>;
async function save(doc: RecordDoc) {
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
      throw new AppError('CONFLICT', 409, 'This URL slug already exists.');
    throw error;
  }
}
function assign(kind: DirectoryKind, doc: RecordDoc, input: unknown) {
  const { seoTitle, seoDescription, ...fields } = directorySchemas[kind].parse(input);
  for (const [key, value] of Object.entries(fields)) doc.set(key, value);
  doc.set('seo', { title: seoTitle, description: seoDescription });
  return fields;
}
export async function createDirectory(kind: DirectoryKind, input: unknown) {
  await connectDb();
  const doc = new directoryModels[kind]();
  assign(kind, doc, input);
  await save(doc);
  return editorDirectoryDto(kind, doc);
}
export async function updateDirectory(
  kind: DirectoryKind,
  id: string,
  data: DirectoryMutation,
  actor: { _id: Types.ObjectId; role: string },
) {
  await connectDb();
  const doc = await directoryModels[kind].findById(id);
  if (!doc) throw new AppError('NOT_FOUND', 404, 'Record not found.');
  if (doc.__v !== data.version)
    throw new AppError(
      'CONFLICT',
      409,
      'Another editor changed this record. Reload before saving.',
    );
  const fields = directorySchemas[kind].parse(data.content);
  if (data.action === 'publish') {
    if (actor.role !== 'Admin')
      throw new AppError('FORBIDDEN', 403, 'Administrator approval is required.');
    if (
      !data.confirmAccuracy ||
      fields.developmentOnly ||
      !fields.sourceReference ||
      !fields.publishedAt
    )
      throw new AppError(
        'VALIDATION_ERROR',
        422,
        'Confirm genuine content, management evidence and publication date.',
      );
    if (kind === 'faculty') {
      const faculty = directorySchemas.faculty.parse(fields);
      if (
        !faculty.currentAppointmentVerified ||
        !faculty.consentApproved ||
        !faculty.position ||
        !faculty.department ||
        !faculty.verifiedUntil ||
        new Date(faculty.verifiedUntil) <=
          new Date(Math.max(Date.now(), Date.parse(faculty.publishedAt!)))
      )
        throw new AppError(
          'VALIDATION_ERROR',
          422,
          'Confirm current appointment, public-profile consent, designation, department and a future verification expiry.',
        );
      if (
        faculty.assetId &&
        (!faculty.portraitApprovalConfirmed || !(await approvedImage(faculty.assetId)))
      )
        throw new AppError(
          'VALIDATION_ERROR',
          422,
          'The portrait must have approved rights, consent and available bytes.',
        );
    } else {
      const vacancy = directorySchemas.vacancies.parse(fields);
      if (
        !vacancy.category ||
        !vacancy.employmentType ||
        !vacancy.location ||
        !vacancy.summary ||
        !vacancy.description ||
        !vacancy.closesAt ||
        new Date(vacancy.closesAt) <=
          new Date(Math.max(Date.now(), Date.parse(vacancy.publishedAt!)))
      )
        throw new AppError(
          'VALIDATION_ERROR',
          422,
          'Confirm category, employment, location, description and a closing date after publication and the present time.',
        );
    }
  }
  assign(kind, doc, fields);
  doc.state =
    data.action === 'publish' ? 'published' : data.action === 'send-review' ? 'review' : 'draft';
  doc.needsVerification = data.action !== 'publish';
  doc.approvedAt = data.action === 'publish' ? new Date() : undefined;
  doc.approvedBy = data.action === 'publish' ? actor._id : undefined;
  await save(doc);
  return editorDirectoryDto(kind, doc);
}
export async function archiveDirectory(kind: DirectoryKind, id: string, version: number) {
  await connectDb();
  const doc = await directoryModels[kind].findById(id);
  if (!doc) throw new AppError('NOT_FOUND', 404, 'Record not found.');
  if (doc.__v !== version)
    throw new AppError(
      'CONFLICT',
      409,
      'Another editor changed this record. Reload before archiving.',
    );
  doc.state = 'archived';
  await save(doc);
  return editorDirectoryDto(kind, doc);
}
