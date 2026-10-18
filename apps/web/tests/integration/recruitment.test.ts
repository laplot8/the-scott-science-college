import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import { Vacancy } from '@/models';
import { JobApplication } from '@/models/private-submissions';
import { applyForJob, deliverJob } from '@/services/job-applications';
import * as email from '@/lib/email';
import { resumePdf } from '../fixtures/private';
process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/scott_job_test_${Date.now()}`;
const input = {
  slug: 'synthetic-job',
  name: 'Synthetic Applicant',
  email: 'job-integration@example.test',
  phone: '+923001234567',
  summary: 'Synthetic local qualifications and experience.',
  consent: true,
};
const file = () =>
  new File([new Uint8Array(resumePdf())], 'resume.pdf', { type: 'application/pdf' });
describe('Private recruitment persistence and recovery', () => {
  beforeAll(async () => {
    await connectDb();
    await JobApplication.createIndexes();
    await Vacancy.collection.insertOne({
      title: 'Synthetic Job',
      slug: input.slug,
      state: 'published',
      needsVerification: false,
      developmentOnly: false,
      approvedAt: new Date(),
      approvedBy: new Types.ObjectId(),
      sourceReference: 'Synthetic test approval',
      publishedAt: new Date(Date.now() - 60000),
      closesAt: new Date(Date.now() + 86400000),
      recruitmentStatus: 'open',
      category: 'academic',
      employmentType: 'contract',
      location: 'Synthetic Campus',
      summary: 'Synthetic vacancy summary.',
      description: 'Synthetic vacancy for integration testing only.',
    });
  });
  afterAll(async () => {
    await (await connectDb()).disconnect();
  });
  it('uses atomic payload-bound idempotency and hides PII and file bytes in ordinary queries', async () => {
    const key = crypto.randomUUID();
    const results = await Promise.all([
      applyForJob(input, file(), key),
      applyForJob(input, file(), key),
    ]);
    expect(results[0].reference).toBe(results[1].reference);
    expect(await JobApplication.countDocuments()).toBe(1);
    const row = await JobApplication.findOne().lean();
    expect(row?.email).toBeUndefined();
    expect(row?.resume).toBeUndefined();
    await expect(
      applyForJob({ ...input, summary: 'A changed synthetic application summary.' }, file(), key),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });
  it('keeps application when SMTP fails and retries durable acknowledgment without duplicating data', async () => {
    const fail = vi
      .spyOn(email, 'sendPrivateEmail')
      .mockRejectedValueOnce(new Error('Synthetic SMTP outage'));
    const key = crypto.randomUUID();
    const result = await applyForJob({ ...input, email: 'job-retry@example.test' }, file(), key);
    expect(result.acknowledgmentStatus).toBe('pending');
    fail.mockRestore();
    await deliverJob(result.reference);
    expect(
      (await JobApplication.findOne({ reference: result.reference }))?.acknowledgmentStatus,
    ).toBe('sent');
    expect(
      (await applyForJob({ ...input, email: 'job-retry@example.test' }, file(), key)).duplicate,
    ).toBe(true);
    expect(await JobApplication.countDocuments()).toBe(2);
  });
});
