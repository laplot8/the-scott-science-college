import 'server-only';
import { randomUUID } from 'node:crypto';
import { AdmissionApplication, Program } from '@/models';
import { connectDb } from '@/lib/db/connection';
import { digest } from '@/lib/auth/crypto';
import { applicationSchema, type ApplicationInput } from '@/lib/admissions/contracts';
import { AppError } from '@/lib/errors';
import { getAdmissions } from '@/repositories/admissions';
import { effectiveProgramFilter, programFields } from '@/repositories/programs';
import { deliverAdmission } from './admission-delivery';
export async function submitApplication(input: ApplicationInput, key: string, requestId: string) {
  const data = applicationSchema.parse(input);
  if (!/^[a-zA-Z0-9_-]{16,128}$/.test(key))
    throw new AppError('VALIDATION_ERROR', 422, 'A valid Idempotency-Key is required.');
  await connectDb();
  const payloadHash = digest(JSON.stringify(data)),
    idempotencyKey = digest(`application:${key}`),
    fingerprint = digest(`application:${new Date().toISOString().slice(0, 10)}:${payloadHash}`);
  let record = await AdmissionApplication.findOne({
    $or: [{ idempotencyKey }, { fingerprint }],
  }).select('+payloadHash');
  let duplicate = !!record;
  if (record && record.payloadHash !== payloadHash)
    throw new AppError('CONFLICT', 409, 'This request key was used for different data.');
  if (!record) {
    const intake = await getAdmissions(),
      policy = intake.content?.applicationPolicy;
    const program =
      intake.status === 'open' && policy?.enabled
        ? await Program.findOne({
            ...effectiveProgramFilter(),
            slug: data.programSlug,
            intakeStatus: 'open',
          })
        : null;
    if (!program || !policy)
      throw new AppError(
        'ADMISSIONS_CLOSED',
        409,
        'Online applications are not available for this program. Contact admissions for guidance.',
      );
    const fields = programFields(program);
    if (
      policy.revision !== data.policyRevision ||
      digest(JSON.stringify(policy)) !== data.policyToken
    )
      throw new AppError(
        'POLICY_CHANGED',
        409,
        'The application notice changed. Keep this page open, review the current notice in a new tab, then reload and re-enter your application.',
      );
    if (
      (fields.combinations.length && !fields.combinations.includes(data.combination)) ||
      (!fields.combinations.length && data.combination !== '')
    )
      throw new AppError(
        'VALIDATION_ERROR',
        422,
        'Choose a currently approved subject combination.',
      );
    try {
      const fieldsToSave = {
        name: data.applicant.name,
        email: data.applicant.email,
        phone: data.applicant.phone,
        guardian: data.guardian,
        academics: data.academics,
        consent: data.consent,
        guardianConsent: data.guardianConsent,
        contractVersion: 2,
        programId: program._id,
        programTitle: program.title,
        programSlug: program.slug,
        subjects: fields.subjects,
        combination: data.combination,
        policyRevision: policy.revision,
        policySnapshot: JSON.stringify(policy),
        retentionReviewAt: new Date(Date.now() + policy.retentionDays * 86400000),
        reference: `SC-${randomUUID()}`,
        payloadHash,
        idempotencyKey,
        fingerprint,
        statusHistory: [{ status: 'received', at: new Date() }],
        audit: [{ event: 'submitted', at: new Date() }],
      };
      record = new AdmissionApplication();
      record.set(fieldsToSave);
      await record.save();
    } catch (error) {
      if (!(typeof error === 'object' && error && 'code' in error && error.code === 11000))
        throw error;
      record = await AdmissionApplication.findOne({
        $or: [{ idempotencyKey }, { fingerprint }],
      }).select('+payloadHash');
      if (!record || record.payloadHash !== payloadHash)
        throw new AppError('CONFLICT', 409, 'This request key was used for different data.');
      duplicate = true;
    }
  }
  // SMTP failures never undo a committed application. Retrying also retries pending email legs.
  await deliverAdmission(String(record._id), requestId);
  const delivery = await AdmissionApplication.findById(record._id);
  return {
    reference: record.reference,
    receivedAt: record.createdAt.toISOString(),
    duplicate,
    acknowledgmentStatus: delivery?.get('acknowledgmentStatus') ?? 'pending',
    notificationStatus: delivery?.notificationStatus ?? 'pending',
  };
}
export type ApplicationReceipt = Awaited<ReturnType<typeof submitApplication>>;
