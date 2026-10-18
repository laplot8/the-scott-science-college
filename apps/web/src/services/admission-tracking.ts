import 'server-only';
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';
import { AdmissionApplication, AdmissionChallenge, AdmissionTrackingSession } from '@/models';
import { connectDb } from '@/lib/db/connection';
import { digest } from '@/lib/auth/crypto';
import { AppError } from '@/lib/errors';
import { sendAdmissionCode } from '@/lib/email';
import { logEvent } from '@/lib/logging';
import {
  applicationStatusSchema,
  trackingStartSchema,
  trackingVerifySchema,
  type ApplicantStatus,
} from '@/lib/admissions/contracts';
export const trackingCookie = 'scott_admission_session';
export const browserCookie = 'scott_admission_browser';
export const trackingCookieOptions = {
  httpOnly: true,
  sameSite: 'strict' as const,
  path: '/api/admissions/tracking',
};
const invalid = () =>
  new AppError(
    'VERIFICATION_FAILED',
    422,
    'The code could not be verified. It may be incorrect, expired or already used. Request a new code if needed.',
  );
const encryptionKey = () => Buffer.from(digest('admission-tracking-outbox-encryption-v1'), 'hex');
function encrypt(code: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(code, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
}
function decrypt(value: string) {
  const bytes = Buffer.from(value, 'base64'),
    decipher = createDecipheriv('aes-256-gcm', encryptionKey(), bytes.subarray(0, 12));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8');
}
export async function startTracking(input: { reference: string; email: string }, browser: string) {
  const data = trackingStartSchema.parse(input);
  await connectDb();
  const application = await AdmissionApplication.findOne({
    reference: data.reference,
    email: data.email,
    contractVersion: 2,
  }).select('_id');
  const challenge = randomBytes(32).toString('hex'),
    code = String(randomInt(0, 100000000)).padStart(8, '0');
  const doc = await AdmissionChallenge.create({
    challengeHash: digest(challenge),
    browserHash: digest(browser),
    codeHash: digest(`tracking:${challenge}:${code}`),
    encryptedCode: encrypt(code),
    applicationId: application?._id,
    expiresAt: new Date(Date.now() + 600000),
  });
  // SMTP runs after the HTTP response: existence and delivery timing are not observable here.
  return { challenge, outboxId: String(doc._id) };
}
export async function deliverTrackingCode(id: string) {
  await connectDb();
  const doc = await AdmissionChallenge.findOneAndUpdate(
    {
      _id: id,
      deliveryStatus: 'pending',
      consumedAt: null,
      expiresAt: { $gt: new Date() },
      $or: [{ deliveryLeaseUntil: null }, { deliveryLeaseUntil: { $lte: new Date() } }],
    },
    { $set: { deliveryLeaseUntil: new Date(Date.now() + 60000) } },
    { returnDocument: 'after' },
  ).select('+applicationId +encryptedCode');
  if (!doc) return;
  try {
    const application = doc.applicationId
      ? await AdmissionApplication.findById(doc.applicationId).select('+email')
      : null;
    if (!application) {
      await AdmissionChallenge.updateOne(
        { _id: doc._id },
        { $set: { deliveryStatus: 'not-applicable' }, $unset: { encryptedCode: 1 } },
      );
      return;
    }
    await sendAdmissionCode(application.email!, decrypt(doc.encryptedCode!));
    await AdmissionChallenge.updateOne(
      { _id: doc._id },
      { $set: { deliveryStatus: 'sent' }, $unset: { encryptedCode: 1 } },
    );
  } catch {
    logEvent('admission_verification_delivery_pending', { code: 'SMTP_UNAVAILABLE' });
  } finally {
    await AdmissionChallenge.updateOne({ _id: doc._id }, { $unset: { deliveryLeaseUntil: 1 } });
  }
}
export async function verifyTracking(input: { challenge: string; code: string }, browser: string) {
  const data = trackingVerifySchema.parse(input);
  await connectDb();
  const doc = await AdmissionChallenge.findOneAndUpdate(
    {
      challengeHash: digest(data.challenge),
      browserHash: digest(browser),
      expiresAt: { $gt: new Date() },
      attempts: { $lt: 5 },
      consumedAt: null,
    },
    { $inc: { attempts: 1 } },
    { returnDocument: 'after' },
  ).select('+codeHash +applicationId');
  const actual = digest(`tracking:${data.challenge}:${data.code}`),
    expected = doc?.codeHash ?? digest('dummy-invalid-code');
  if (
    !timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex')) ||
    !doc?.applicationId
  )
    throw invalid();
  const consumed = await AdmissionChallenge.updateOne(
    { _id: doc._id, consumedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { consumedAt: new Date() }, $unset: { encryptedCode: 1 } },
  );
  if (!consumed.modifiedCount) throw invalid();
  const token = randomBytes(32).toString('hex');
  await AdmissionTrackingSession.create({
    tokenHash: digest(token),
    applicationId: doc.applicationId,
    expiresAt: new Date(Date.now() + 900000),
  });
  return token;
}
export async function trackingStatus(token?: string): Promise<ApplicantStatus> {
  if (!token || !/^[a-f0-9]{64}$/.test(token))
    throw new AppError(
      'VERIFICATION_REQUIRED',
      401,
      'Verify your email to view application status.',
    );
  await connectDb();
  const session = await AdmissionTrackingSession.findOne({
    tokenHash: digest(token),
    expiresAt: { $gt: new Date() },
  });
  const doc = session
    ? await AdmissionApplication.findOne({ _id: session.applicationId, contractVersion: 2 }).select(
        'reference programTitle applicantStatus statusHistory createdAt updatedAt',
      )
    : null;
  if (!doc)
    throw new AppError(
      'VERIFICATION_REQUIRED',
      401,
      'Your secure session has expired. Verify your email again.',
    );
  return {
    reference: doc.reference,
    program: String(doc.get('programTitle')),
    status: applicationStatusSchema.parse(doc.get('applicantStatus')),
    receivedAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    history: (doc.get('statusHistory') ?? []).map((v: { status: unknown; at: Date }) => ({
      status: applicationStatusSchema.parse(v.status),
      at: v.at.toISOString(),
    })),
  };
}
export async function endTracking(token?: string) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return;
  await connectDb();
  await AdmissionTrackingSession.updateOne(
    { tokenHash: digest(token) },
    { $set: { expiresAt: new Date() } },
  );
}
export async function retryTrackingCodes() {
  await connectDb();
  for (const row of await AdmissionChallenge.find({
    deliveryStatus: 'pending',
    consumedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .select('_id')
    .limit(50))
    await deliverTrackingCode(String(row._id));
}
