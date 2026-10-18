import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomBytes, randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import {
  allModels,
  AdmissionApplication,
  AdmissionChallenge,
  AdmissionTrackingSession,
  Program,
  SiteSetting,
} from '@/models';
import { admissionsContentSchema } from '@/lib/content/admissions';
import { submitApplication } from '@/services/admission-applications';
import { deliverAdmission } from '@/services/admission-delivery';
import {
  startTracking,
  deliverTrackingCode,
  verifyTracking,
  trackingStatus,
  endTracking,
} from '@/services/admission-tracking';
import { updateAdmissionReview } from '@/services/admission-review';
import { digest } from '@/lib/auth/crypto';
import * as emailService from '@/lib/email';
import * as connectionService from '@/lib/db/connection';
import { syntheticApplication, syntheticPolicy } from '../fixtures/admissions';
process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/scott_intake_test_${Date.now()}`;
const actor = { _id: new Types.ObjectId(), role: 'Admin' },
  browser = randomBytes(32).toString('hex');
let reference: string, token: string;
async function codeFor(challenge: { outboxId: string }) {
  let code = '';
  const spy = vi
    .spyOn(emailService, 'sendAdmissionCode')
    .mockImplementationOnce(async (_email, value) => {
      code = value;
      return {} as Awaited<ReturnType<typeof emailService.sendAdmissionCode>>;
    });
  try {
    await deliverTrackingCode(challenge.outboxId);
  } finally {
    spy.mockRestore();
  }
  return code;
}
describe('Persisted applications and independently verified tracking', () => {
  beforeAll(async () => {
    await connectDb();
    for (const model of Object.values(allModels)) await model.createIndexes();
    const program = new Program();
    program.set({
      title: 'Synthetic Science',
      slug: 'synthetic-science',
      category: 'intermediate',
      state: 'published',
      needsVerification: false,
      developmentOnly: false,
      approvedAt: new Date(),
      approvedBy: actor._id,
      publishedAt: new Date(0),
      sourceReference: 'Synthetic approval only',
      intakeStatus: 'open',
      subjects: ['Synthetic Physics', 'Synthetic Mathematics'],
      combinations: [syntheticApplication().combination],
    });
    await program.save();
    await SiteSetting.create({
      key: 'admissions',
      needsVerification: false,
      approvedAt: new Date(),
      approvedBy: actor._id,
      value: admissionsContentSchema.parse({
        status: 'open',
        verifiedUntil: new Date(Date.now() + 86400000).toISOString(),
        sourceReferences: ['Synthetic approval only'],
        applicationPolicy: syntheticPolicy,
      }),
    });
  });
  afterAll(async () => {
    await (await connectDb()).disconnect();
  });
  it('commits once under simultaneous retries and delivers a reference-only Mailpit receipt', async () => {
    const key = randomUUID(),
      data = syntheticApplication();
    const results = await Promise.all([
      submitApplication(data, key, 'test'),
      submitApplication(data, key, 'test'),
    ]);
    reference = results[0].reference;
    expect(results[1].reference).toBe(reference);
    expect(await AdmissionApplication.countDocuments()).toBe(1);
    await deliverAdmission(String((await AdmissionApplication.findOne())!._id), 'test');
    const record = await AdmissionApplication.findOne().lean();
    expect(record).not.toHaveProperty('email');
    expect(record).not.toHaveProperty('guardian');
    expect(record).not.toHaveProperty('academics');
    expect(record).not.toHaveProperty('policySnapshot');
    const messages = await fetch('http://127.0.0.1:8025/api/v1/messages').then((r) => r.json());
    const mail = messages.messages.find(
      (m: { Subject: string }) => m.Subject === `Application received: ${reference}`,
    );
    expect(mail).toBeTruthy();
    const body = await fetch(`http://127.0.0.1:8025/api/v1/message/${mail.ID}`).then((r) =>
      r.json(),
    );
    expect(body.Text).toContain(reference);
    expect(body.Text).not.toContain('Synthetic Guardian');
    // The allowed random receipt reference can itself contain the digits "900".
    expect(body.Text.replaceAll(reference, '[reference]')).not.toContain('900');
    await expect(
      submitApplication(
        { ...data, applicant: { ...data.applicant, name: 'Changed' } },
        key,
        'test',
      ),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });
  it('rejects unapproved combinations, closed programs and stale policy text before storing', async () => {
    await expect(
      submitApplication(
        { ...syntheticApplication('bad@example.test'), combination: 'Forged' },
        randomUUID(),
        'test',
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await expect(
      submitApplication(
        { ...syntheticApplication('stale@example.test'), policyToken: 'f'.repeat(64) },
        randomUUID(),
        'test',
      ),
    ).rejects.toMatchObject({ code: 'POLICY_CHANGED' });
    await Program.updateOne({ slug: 'synthetic-science' }, { $set: { intakeStatus: 'closed' } });
    await expect(
      submitApplication(syntheticApplication('closed@example.test'), randomUUID(), 'test'),
    ).rejects.toMatchObject({ code: 'ADMISSIONS_CLOSED' });
    await Program.updateOne({ slug: 'synthetic-science' }, { $set: { intakeStatus: 'open' } });
    expect(await AdmissionApplication.countDocuments()).toBe(1);
  });
  it('preserves a commit during SMTP outage and retries only pending delivery without duplication', async () => {
    const spy = vi
      .spyOn(emailService, 'sendAdmissionAcknowledgment')
      .mockRejectedValueOnce(new Error('Synthetic SMTP outage'));
    const data = syntheticApplication('pending-intake@example.test'),
      key = randomUUID();
    try {
      const receipt = await submitApplication(data, key, 'test');
      expect(receipt.acknowledgmentStatus).toBe('pending');
    } finally {
      spy.mockRestore();
    }
    const retried = await submitApplication(data, key, 'test');
    expect(retried.duplicate).toBe(true);
    expect(retried.acknowledgmentStatus).toBe('sent');
    expect(await AdmissionApplication.countDocuments()).toBe(2);
  });
  it('never grants status from a reference or unknown email and stores no raw OTP', async () => {
    await expect(trackingStatus()).rejects.toMatchObject({ code: 'VERIFICATION_REQUIRED' });
    const unknown = await startTracking({ reference, email: 'unknown@example.test' }, browser);
    expect(unknown.challenge).toHaveLength(64);
    await expect(
      verifyTracking({ challenge: unknown.challenge, code: '00000000' }, browser),
    ).rejects.toMatchObject({ code: 'VERIFICATION_FAILED' });
    const challenge = await startTracking(
        { reference, email: syntheticApplication().applicant.email },
        browser,
      ),
      code = await codeFor(challenge);
    expect(code).toMatch(/^\d{8}$/);
    const stored = await AdmissionChallenge.findById(challenge.outboxId).select(
      '+codeHash +encryptedCode',
    );
    expect(stored?.codeHash).not.toBe(code);
    expect(stored?.encryptedCode).toBeUndefined();
    await expect(
      verifyTracking({ challenge: challenge.challenge, code }, 'other-browser'),
    ).rejects.toMatchObject({ code: 'VERIFICATION_FAILED' });
    token = await verifyTracking({ challenge: challenge.challenge, code }, browser);
    await expect(
      verifyTracking({ challenge: challenge.challenge, code }, browser),
    ).rejects.toMatchObject({ code: 'VERIFICATION_FAILED' });
    expect(await AdmissionTrackingSession.findOne({ tokenHash: digest(token) })).toBeTruthy();
    const status = await trackingStatus(token);
    expect(status.reference).toBe(reference);
    for (const field of [
      'email',
      'name',
      'guardian',
      'academics',
      'audit',
      'policySnapshot',
      'applicationId',
    ])
      expect(status).not.toHaveProperty(field);
  });
  it('expires codes and caps attempts independently of TTL cleanup', async () => {
    const expired = await startTracking(
        { reference, email: syntheticApplication().applicant.email },
        browser,
      ),
      code = await codeFor(expired);
    await AdmissionChallenge.updateOne(
      { _id: expired.outboxId },
      { $set: { expiresAt: new Date(0) } },
    );
    await expect(
      verifyTracking({ challenge: expired.challenge, code }, browser),
    ).rejects.toMatchObject({ code: 'VERIFICATION_FAILED' });
    const capped = await startTracking(
        { reference, email: syntheticApplication().applicant.email },
        browser,
      ),
      valid = await codeFor(capped),
      wrong = valid === '00000000' ? '11111111' : '00000000';
    for (let i = 0; i < 5; i++)
      await expect(
        verifyTracking({ challenge: capped.challenge, code: wrong }, browser),
      ).rejects.toMatchObject({ code: 'VERIFICATION_FAILED' });
    await expect(
      verifyTracking({ challenge: capped.challenge, code: valid }, browser),
    ).rejects.toMatchObject({ code: 'VERIFICATION_FAILED' });
    expect((await AdmissionChallenge.findById(capped.outboxId))?.attempts).toBe(5);
  });
  it('isolates applicants, restricts staff updates and returns live safe history without notes', async () => {
    const second = await AdmissionApplication.findOne({ email: 'pending-intake@example.test' });
    const challenge = await startTracking(
        { reference: second!.reference, email: 'pending-intake@example.test' },
        'second-browser',
      ),
      code = await codeFor(challenge);
    const other = await verifyTracking({ challenge: challenge.challenge, code }, 'second-browser');
    expect((await trackingStatus(other)).reference).toBe(second!.reference);
    expect((await trackingStatus(token)).reference).toBe(reference);
    const mutation = {
      reference,
      version: 0,
      status: 'under-review' as const,
      internalNote: 'PRIVATE synthetic note',
    };
    await expect(
      updateAdmissionReview(mutation, { ...actor, role: 'Editor' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await updateAdmissionReview(mutation, actor);
    await expect(updateAdmissionReview(mutation, actor)).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    const visible = await trackingStatus(token);
    expect(visible.status).toBe('under-review');
    expect(visible.history).toHaveLength(2);
    expect(JSON.stringify(visible)).not.toContain('PRIVATE');
    await endTracking(other);
    await expect(trackingStatus(other)).rejects.toMatchObject({ code: 'VERIFICATION_REQUIRED' });
    await AdmissionTrackingSession.updateOne(
      { tokenHash: digest(token) },
      { $set: { expiresAt: new Date(0) } },
    );
    await expect(trackingStatus(token)).rejects.toMatchObject({ code: 'VERIFICATION_REQUIRED' });
  });
  it('does not issue a receipt when MongoDB is unavailable and recovers the same retry safely', async () => {
    const data = syntheticApplication('database-retry@example.test'),
      key = randomUUID();
    const before = await AdmissionApplication.countDocuments();
    const failure = vi
      .spyOn(connectionService, 'connectDb')
      .mockRejectedValueOnce(new Error('DATABASE_UNAVAILABLE'));
    try {
      await expect(submitApplication(data, key, 'test')).rejects.toThrow('DATABASE_UNAVAILABLE');
    } finally {
      failure.mockRestore();
    }
    expect(await AdmissionApplication.countDocuments()).toBe(before);
    const result = await submitApplication(data, key, 'test');
    expect((await submitApplication(data, key, 'test')).reference).toBe(result.reference);
    expect(await AdmissionApplication.countDocuments()).toBe(before + 1);
  });
  it('retains encrypted verification outbox work through SMTP failure and safely retries it', async () => {
    const challenge = await startTracking(
      { reference, email: syntheticApplication().applicant.email },
      browser,
    );
    const failure = vi
      .spyOn(emailService, 'sendAdmissionCode')
      .mockRejectedValueOnce(new Error('Synthetic SMTP failure'));
    try {
      await deliverTrackingCode(challenge.outboxId);
    } finally {
      failure.mockRestore();
    }
    const pending = await AdmissionChallenge.findById(challenge.outboxId).select('+encryptedCode');
    expect(pending?.deliveryStatus).toBe('pending');
    expect(pending?.encryptedCode).toMatch(/^[A-Za-z0-9+/]+=*$/);
    const code = await codeFor(challenge);
    expect(code).toMatch(/^\d{8}$/);
    expect((await AdmissionChallenge.findById(challenge.outboxId))?.deliveryStatus).toBe('sent');
    const credential = await verifyTracking({ challenge: challenge.challenge, code }, browser);
    expect((await trackingStatus(credential)).reference).toBe(reference);
    await endTracking(credential);
  });
});
