import 'server-only';
import type { Types } from 'mongoose';
import type { z } from '@/lib/validation/runtime';
import { AdmissionApplication } from '@/models';
import { connectDb } from '@/lib/db/connection';
import { AppError } from '@/lib/errors';
import {
  referenceSchema,
  reviewMutationSchema,
  applicationStatusSchema,
} from '@/lib/admissions/contracts';
export async function admissionReview(reference: string) {
  await connectDb();
  const doc = await AdmissionApplication.findOne({
    reference: referenceSchema.parse(reference),
    contractVersion: 2,
  }).select('reference programTitle applicantStatus reviewVersion createdAt retentionReviewAt');
  if (!doc) throw new AppError('NOT_FOUND', 404, 'No application is available for this reference.');
  return {
    reference: doc.reference,
    program: String(doc.get('programTitle')),
    status: applicationStatusSchema.parse(doc.get('applicantStatus')),
    version: Number(doc.get('reviewVersion')),
    receivedAt: doc.createdAt.toISOString(),
    retentionReviewAt: (doc.get('retentionReviewAt') as Date).toISOString(),
  };
}
export async function updateAdmissionReview(
  input: z.infer<typeof reviewMutationSchema>,
  actor: { _id: Types.ObjectId; role: string },
) {
  if (actor.role !== 'Admin')
    throw new AppError('FORBIDDEN', 403, 'An authorized admissions administrator is required.');
  const data = reviewMutationSchema.parse(input);
  await connectDb();
  const at = new Date();
  const result = await AdmissionApplication.updateOne(
    {
      reference: data.reference,
      contractVersion: 2,
      reviewVersion: data.version,
      'statusHistory.199': { $exists: false },
    },
    {
      $set: { applicantStatus: data.status },
      $inc: { reviewVersion: 1 },
      $push: {
        statusHistory: { status: data.status, at },
        audit: { event: 'status-changed', at, actorId: actor._id, note: data.internalNote },
      },
    },
  );
  if (!result.modifiedCount)
    throw new AppError(
      'CONFLICT',
      409,
      'The application changed or its review history needs administrative attention. Reload before updating.',
    );
  return admissionReview(data.reference);
}
