import 'server-only';
import type { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import { SiteSetting } from '@/models';
import { AppError } from '@/lib/errors';
import { admissionsContentSchema, type AdmissionsMutation } from '@/lib/content/admissions';
import { approvedImage } from '@/repositories/media';
export async function editorAdmissionsDto() {
  await connectDb();
  const doc = await SiteSetting.findOne({ key: 'admissions' });
  const parsed = admissionsContentSchema.safeParse(doc?.value);
  return {
    version: doc?.__v ?? 0,
    approved: !!(
      doc &&
      !doc.needsVerification &&
      doc.approvedAt &&
      doc.approvedBy &&
      parsed.success
    ),
    content: parsed.success ? parsed.data : admissionsContentSchema.parse({}),
  };
}
export type EditorAdmissions = Awaited<ReturnType<typeof editorAdmissionsDto>>;
export async function updateAdmissions(
  data: AdmissionsMutation,
  actor: { _id: Types.ObjectId; role: string },
) {
  await connectDb();
  const existing = await SiteSetting.findOne({ key: 'admissions' });
  const doc = existing ?? new SiteSetting({ key: 'admissions' });
  if ((existing?.__v ?? 0) !== data.version)
    throw new AppError('CONFLICT', 409, 'Another editor changed admissions. Reload before saving.');
  if (data.action === 'publish') {
    if (actor.role !== 'Admin')
      throw new AppError('FORBIDDEN', 403, 'Administrator approval is required.');
    if (
      !data.confirmAccuracy ||
      !data.content.sourceReferences.length ||
      !data.content.verifiedUntil ||
      new Date(data.content.verifiedUntil) <= new Date()
    )
      throw new AppError(
        'VALIDATION_ERROR',
        422,
        'Confirm management approval, source references and a future verification expiry.',
      );
    if (data.content.assetId && !(await approvedImage(data.content.assetId)))
      throw new AppError(
        'VALIDATION_ERROR',
        422,
        'The admissions photograph is not approved and available.',
      );
    const old = admissionsContentSchema.safeParse(existing?.value);
    if (
      data.content.applicationPolicy.enabled &&
      old.success &&
      old.data.applicationPolicy.enabled &&
      JSON.stringify(old.data.applicationPolicy) !==
        JSON.stringify(data.content.applicationPolicy) &&
      old.data.applicationPolicy.revision === data.content.applicationPolicy.revision
    )
      throw new AppError(
        'VALIDATION_ERROR',
        422,
        'Use a new notice revision when changing the application policy.',
      );
  }
  doc.value = data.content;
  doc.markModified('value');
  doc.needsVerification = data.action !== 'publish';
  doc.approvedAt = data.action === 'publish' ? new Date() : undefined;
  doc.approvedBy = data.action === 'publish' ? actor._id : undefined;
  try {
    await doc.save();
  } catch (error) {
    if (
      (error instanceof Error && error.name === 'VersionError') ||
      (typeof error === 'object' && error && 'code' in error && error.code === 11000)
    )
      throw new AppError(
        'CONFLICT',
        409,
        'Another editor changed admissions. Reload before saving.',
      );
    throw error;
  }
  return editorAdmissionsDto();
}
