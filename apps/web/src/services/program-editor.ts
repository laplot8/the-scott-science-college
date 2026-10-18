import 'server-only';
import { Program } from '@/models';
import { connectDb } from '@/lib/db/connection';
import { AppError } from '@/lib/errors';
import { programFields } from '@/repositories/programs';
import { programIdentity, type ProgramDraft, type ProgramMutation } from '@/lib/content/programs';
import { approvedImage } from '@/repositories/media';
import type { Types } from 'mongoose';
export function editorProgramDto(doc: InstanceType<typeof Program>) {
  return {
    id: String(doc._id),
    version: doc.__v,
    state: doc.state ?? 'draft',
    ...programFields(doc),
  };
}
export type EditorProgram = ReturnType<typeof editorProgramDto>;
async function save(doc: InstanceType<typeof Program>) {
  try {
    await doc.save();
  } catch (error) {
    if (error instanceof Error && error.name === 'VersionError')
      throw new AppError(
        'CONFLICT',
        409,
        'Another editor changed this program. Reload before saving.',
      );
    if (typeof error === 'object' && error && 'code' in error && error.code === 11000)
      throw new AppError('CONFLICT', 409, 'A program with this title or URL slug already exists.');
    throw error;
  }
}
function assign(doc: InstanceType<typeof Program>, data: ProgramDraft) {
  const { seoTitle, seoDescription, ...fields } = data;
  for (const [key, value] of Object.entries(fields)) doc.set(key, value);
  doc.set('dedupeKey', programIdentity(data.title));
  doc.set('admissionsOpen', data.intakeStatus === 'open');
  doc.set('seo', { title: seoTitle, description: seoDescription });
}
export async function createProgram(data: ProgramDraft) {
  await connectDb();
  const doc = new Program();
  assign(doc, data);
  await save(doc);
  return editorProgramDto(doc);
}
export async function updateProgram(
  id: string,
  data: ProgramMutation,
  actor: { _id: Types.ObjectId; role: string },
) {
  await connectDb();
  const doc = await Program.findById(id);
  if (!doc) throw new AppError('NOT_FOUND', 404, 'Program not found.');
  if (doc.__v !== data.version)
    throw new AppError(
      'CONFLICT',
      409,
      'Another editor changed this program. Reload before saving.',
    );
  const { version, action, confirmAccuracy, ...fields } = data;
  void version;
  if (action !== 'save-draft' && !fields.sourceReference)
    throw new AppError(
      'VALIDATION_ERROR',
      422,
      'Record a program verification reference before review.',
    );
  if (action === 'publish') {
    if (actor.role !== 'Admin')
      throw new AppError('FORBIDDEN', 403, 'Administrator approval is required.');
    if (
      !confirmAccuracy ||
      fields.developmentOnly ||
      !fields.category ||
      !fields.publishedAt ||
      !programIdentity(fields.title)
    )
      throw new AppError(
        'VALIDATION_ERROR',
        422,
        'Confirm genuine verified program details, category and publication date.',
      );
    if (fields.assetId && !(await approvedImage(fields.assetId)))
      throw new AppError(
        'VALIDATION_ERROR',
        422,
        'The program photograph is not approved and available.',
      );
  }
  assign(doc, fields);
  doc.state = action === 'publish' ? 'published' : action === 'send-review' ? 'review' : 'draft';
  doc.needsVerification = action !== 'publish';
  doc.approvedAt = action === 'publish' ? new Date() : undefined;
  doc.approvedBy = action === 'publish' ? actor._id : undefined;
  await save(doc);
  return editorProgramDto(doc);
}
export async function archiveProgram(id: string, version: number) {
  await connectDb();
  const doc = await Program.findById(id);
  if (!doc) throw new AppError('NOT_FOUND', 404, 'Program not found.');
  if (doc.__v !== version)
    throw new AppError(
      'CONFLICT',
      409,
      'Another editor changed this program. Reload before archiving.',
    );
  doc.state = 'archived';
  await save(doc);
  return editorProgramDto(doc);
}
