import 'server-only';
import { randomUUID } from 'node:crypto';
import { ContactInquiry, SupportTicket, AdmissionApplication } from '@/models';
import { connectDb } from '@/lib/db/connection';
import { digest } from '@/lib/auth/crypto';
import { AppError } from '@/lib/errors';
import { sendNotification } from '@/lib/email';
import { logEvent } from '@/lib/logging';
import { deliverContact } from './contact-delivery';
const collections = {
  contact: ContactInquiry,
  support: SupportTicket,
  admission: AdmissionApplication,
};
export type SubmissionKind = keyof typeof collections;
export async function submit(
  kind: SubmissionKind,
  data: Record<string, unknown>,
  key: string,
  requestId: string,
) {
  if (kind === 'admission')
    throw new AppError(
      'ADMISSIONS_CLOSED',
      409,
      'Use the complete approved online application workflow.',
    );
  if (!/^[a-zA-Z0-9_-]{16,128}$/.test(key))
    throw new AppError(
      'VALIDATION_ERROR',
      422,
      'Provide an Idempotency-Key of 16–128 letters, digits, underscores or hyphens.',
    );
  await connectDb();
  const collection = collections[kind];
  const payloadHash = digest(JSON.stringify(data));
  const idempotencyKey = digest(`${kind}:${key}`);
  const fingerprint = digest(`${kind}:${new Date().toISOString().slice(0, 10)}:${payloadHash}`);
  const existing = await collection
    .findOne({ $or: [{ idempotencyKey }, { fingerprint }] })
    .select('+payloadHash');
  if (existing) {
    if (existing.payloadHash !== payloadHash)
      throw new AppError(
        'CONFLICT',
        409,
        'This request key has already been used for different data.',
      );
    return {
      reference: existing.reference,
      notificationStatus: existing.notificationStatus,
      ...(kind === 'contact'
        ? { acknowledgmentStatus: existing.get('acknowledgmentStatus') ?? 'pending' }
        : {}),
      duplicate: true,
    };
  }
  try {
    const record = await collection.create({
      ...data,
      reference: `SC-${randomUUID()}`,
      idempotencyKey,
      fingerprint,
      payloadHash,
    });
    if (kind === 'contact') {
      await deliverContact(String(record._id), requestId).catch(() =>
        logEvent('contact_delivery_pending', { requestId, code: 'DELIVERY_RETRY_REQUIRED' }),
      );
      const delivery = await ContactInquiry.findById(record._id).select(
        'notificationStatus acknowledgmentStatus',
      );
      return {
        reference: record.reference,
        notificationStatus: delivery?.notificationStatus ?? 'pending',
        acknowledgmentStatus: delivery?.get('acknowledgmentStatus') ?? 'pending',
        duplicate: false,
      };
    }
    try {
      await sendNotification(kind, record.reference);
      record.notificationStatus = 'sent';
      record.notificationSentAt = new Date();
      await record.save();
    } catch {
      logEvent('notification_pending', { requestId, code: 'SMTP_UNAVAILABLE' });
    }
    return {
      reference: record.reference,
      notificationStatus: record.notificationStatus,
      duplicate: false,
    };
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
      const duplicate = await collection
        .findOne({ $or: [{ idempotencyKey }, { fingerprint }] })
        .select('+payloadHash');
      if (duplicate?.payloadHash === payloadHash)
        return {
          reference: duplicate.reference,
          notificationStatus: duplicate.notificationStatus,
          ...(kind === 'contact'
            ? { acknowledgmentStatus: duplicate.get('acknowledgmentStatus') ?? 'pending' }
            : {}),
          duplicate: true,
        };
      throw new AppError('CONFLICT', 409, 'This request key has already been used.');
    }
    throw error;
  }
}
