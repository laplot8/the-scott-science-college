import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { connectDb } from '@/lib/db/connection';
import { allModels, ContactInquiry, EditorialUser } from '@/models';
import { submit } from '@/services/submissions';
import { hashPassword } from '@/lib/auth/crypto';
import { rateLimit } from '@/lib/rate-limit';
import * as emailService from '@/lib/email';
const testDb = `scott_test_${Date.now()}`;
process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/${testDb}`;
describe('real MongoDB and Mailpit', () => {
  beforeAll(async () => {
    await connectDb();
    for (const m of Object.values(allModels)) await m.createIndexes();
  });
  afterAll(async () => {
    await (await connectDb()).disconnect();
  });
  it('persists one submission under parallel retries, captures email, and protects PII', async () => {
    const key = randomUUID();
    const data = {
      name: 'Development Test',
      email: 'integration@example.test',
      message: 'Synthetic integration fixture',
      consent: true,
    };
    const results = await Promise.all([
      submit('contact', data, key, randomUUID()),
      submit('contact', data, key, randomUUID()),
    ]);
    expect(results[0].reference).toBe(results[1].reference);
    expect(await ContactInquiry.countDocuments()).toBe(1);
    const record = await ContactInquiry.findOne().lean();
    expect(record?.email).toBeUndefined();
    const retry = await submit('contact', data, randomUUID(), randomUUID());
    expect(retry.duplicate).toBe(true);
    await expect(
      submit('contact', { ...data, message: 'Different data' }, key, randomUUID()),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    const messages = await fetch('http://127.0.0.1:8025/api/v1/messages').then((r) => r.json());
    expect(
      messages.messages.some((m: { Subject: string }) => m.Subject.includes(results[0].reference)),
    ).toBe(true);
  });
  it('atomically enforces bounded mutation rate limits', async () => {
    const request = new Request('http://localhost:3000');
    const scope = randomUUID();
    await rateLimit(request, scope, 2);
    await rateLimit(request, scope, 2);
    await expect(rateLimit(request, scope, 2)).rejects.toMatchObject({ code: 'RATE_LIMITED' });
  });
  it('keeps a stored inquiry and reports pending when email fails', async () => {
    const failure = vi
      .spyOn(emailService, 'sendNotification')
      .mockRejectedValueOnce(new Error('Synthetic SMTP outage'));
    try {
      const result = await submit(
        'contact',
        {
          name: 'Synthetic pending fixture',
          email: 'pending@example.test',
          message: 'SMTP failure fixture',
          consent: true,
        },
        randomUUID(),
        randomUUID(),
      );
      expect(result.notificationStatus).toBe('pending');
      expect(await ContactInquiry.exists({ reference: result.reference })).toBeTruthy();
    } finally {
      failure.mockRestore();
    }
  });
  it('rejects unapproved admissions and keeps editorial passwords private', async () => {
    await expect(
      submit(
        'admission',
        {
          name: 'Development Test',
          email: 'admission@example.test',
          consent: true,
          programId: 'a'.repeat(24),
        },
        randomUUID(),
        randomUUID(),
      ),
    ).rejects.toMatchObject({ code: 'ADMISSIONS_CLOSED' });
    await EditorialUser.create({
      email: 'test-editor@example.test',
      displayName: 'Development fixture',
      role: 'Editor',
      passwordHash: await hashPassword('long-development-fixture-password'),
    });
    expect((await EditorialUser.findOne().lean())?.passwordHash).toBeUndefined();
  });
});
