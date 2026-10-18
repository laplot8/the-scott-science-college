import 'server-only';
import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import { JobApplication, PrivateAccessAudit } from '@/models/private-submissions';
import { Vacancy } from '@/models';
import { effectiveVacancyFilter, getVacancy } from '@/repositories/directory';
import { connectDb } from '@/lib/db/connection';
import { digest } from '@/lib/auth/crypto';
import { AppError } from '@/lib/errors';
import { jobApplicationSchema } from '@/lib/private-submissions/contracts';
import { resumeUpload } from '@/lib/private-submissions/uploads';
import { sendPrivateEmail } from '@/lib/email';
import { logEvent } from '@/lib/logging';
export async function deliverJob(reference: string) {
  await connectDb();
  const lease = new Date(Date.now() + 60000);
  const row = await JobApplication.findOneAndUpdate(
    {
      reference,
      acknowledgmentStatus: 'pending',
      $or: [{ deliveryLeaseUntil: null }, { deliveryLeaseUntil: { $lte: new Date() } }],
    },
    { $set: { deliveryLeaseUntil: lease } },
    { returnDocument: 'after' },
  ).select('+email');
  if (!row) return;
  try {
    await sendPrivateEmail(row.email!, {
      subject: `Job application received: ${reference}`,
      text: `Your job application was saved.\nReference: ${reference}\nThis is a receipt, not an employment offer or a promised response time. Your CV is stored privately and is not attached to this email.`,
    });
    await JobApplication.updateOne(
      { _id: row._id, deliveryLeaseUntil: lease },
      { $set: { acknowledgmentStatus: 'sent' } },
    );
  } catch {
    logEvent('job_acknowledgment_pending', { code: 'SMTP_UNAVAILABLE' });
  } finally {
    await JobApplication.updateOne(
      { _id: row._id, deliveryLeaseUntil: lease },
      { $unset: { deliveryLeaseUntil: 1 } },
    );
  }
}
export async function applyForJob(raw: unknown, file: File | undefined, key: string) {
  const input = jobApplicationSchema.parse(raw);
  if (!/^[a-zA-Z0-9_-]{16,128}$/.test(key))
    throw new AppError('VALIDATION_ERROR', 422, 'Provide a valid Idempotency-Key.');
  const resume = await resumeUpload(file);
  await connectDb();
  const idempotencyKey = digest(`job:${key}`),
    payloadHash = digest(JSON.stringify(input) + resume.sha256);
  const receipt = async (row: InstanceType<typeof JobApplication>, duplicate: boolean) => {
    if (row.payloadHash !== payloadHash)
      throw new AppError(
        'CONFLICT',
        409,
        'This request key has already been used for different data.',
      );
    await deliverJob(row.reference);
    const status = await JobApplication.findById(row._id);
    return {
      reference: row.reference,
      acknowledgmentStatus: status?.acknowledgmentStatus ?? 'pending',
      duplicate,
    };
  };
  const existing = await JobApplication.findOne({ idempotencyKey }).select('+payloadHash');
  if (existing) return receipt(existing, true);
  const publicJob = await getVacancy(input.slug);
  const job = publicJob
    ? await Vacancy.findOne({ ...effectiveVacancyFilter(), slug: input.slug })
    : null;
  if (!job)
    throw new AppError('NOT_FOUND', 404, 'This vacancy is no longer accepting applications.');
  try {
    const { slug, website, ...personal } = input;
    void slug;
    void website;
    const row = await JobApplication.create({
      ...personal,
      vacancyId: job._id,
      vacancyTitle: job.title,
      reference: `JOB-${randomUUID()}`,
      idempotencyKey,
      payloadHash,
      resume,
      consentAt: new Date(),
    });
    return receipt(row, false);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
      const row = await JobApplication.findOne({ idempotencyKey }).select('+payloadHash');
      if (row) return receipt(row, true);
    }
    throw error;
  }
}
export async function recruitmentRecords(actorId: Types.ObjectId, reference: string) {
  await connectDb();
  if (!reference)
    return (await JobApplication.find().sort({ createdAt: -1, _id: -1 }).limit(50)).map((row) => ({
      reference: row.reference,
      vacancyTitle: row.vacancyTitle,
      createdAt: row.createdAt.toISOString(),
    }));
  const row = await JobApplication.findOne({ reference }).select(
    '+name +email +phone +summary +message',
  );
  if (!row) throw new AppError('NOT_FOUND', 404, 'Application not found.');
  await PrivateAccessAudit.create({ actorId, reference, action: 'recruitment-detail-read' });
  return {
    reference: row.reference,
    vacancyTitle: row.vacancyTitle,
    createdAt: row.createdAt.toISOString(),
    name: row.name,
    email: row.email,
    phone: row.phone,
    summary: row.summary,
    message: row.message,
    acknowledgmentStatus: row.acknowledgmentStatus,
  };
}
