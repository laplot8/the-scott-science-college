import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import { allModels, ContactInquiry, Program, SiteSetting } from '@/models';
import { submit } from '@/services/submissions';
import { deliverContact, retryContactEmails } from '@/services/contact-delivery';
import * as mail from '@/lib/email';
import { createProgram, updateProgram, archiveProgram } from '@/services/program-editor';
import { programDraftSchema, programMutationSchema } from '@/lib/content/programs';
import { getProgramHub, getApprovedProgram } from '@/repositories/programs';
import { approvedSetting } from '@/repositories/public-site';
import { contactSettingSchema } from '@/lib/content/contracts';
process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/scott_contact_programs_test_${Date.now()}`;
const admin = { _id: new Types.ObjectId(), role: 'Admin' },
  source = 'Synthetic local approval reference',
  past = new Date(Date.now() - 60000).toISOString();
describe('Contact receipts and approved programs', () => {
  beforeAll(async () => {
    await connectDb();
    for (const model of Object.values(allModels)) await model.createIndexes();
  });
  afterAll(async () => {
    await (await connectDb()).disconnect();
  });
  it('persists once, delivers two reference-only emails and does not resend sent legs', async () => {
    const fields = {
      name: 'Synthetic inquiry',
      email: 'contact-phase09@example.test',
      phone: '+92 300 0000000',
      subject: 'Synthetic subject',
      category: 'programs',
      message: 'Synthetic secret text excluded from emails',
      consent: true,
    };
    const key = randomUUID(),
      result = await submit('contact', fields, key, randomUUID());
    expect(result).toMatchObject({ notificationStatus: 'sent', acknowledgmentStatus: 'sent' });
    const record = await ContactInquiry.findOne({ reference: result.reference }).lean();
    expect(record?.email).toBeUndefined();
    const inbox = await fetch('http://127.0.0.1:8025/api/v1/messages').then((r) => r.json());
    const messages = inbox.messages.filter((v: { Subject: string }) =>
      v.Subject.includes(result.reference),
    );
    expect(messages).toHaveLength(2);
    for (const message of messages) {
      const full = await fetch(`http://127.0.0.1:8025/api/v1/message/${message.ID}`).then((r) =>
        r.json(),
      );
      expect(full.Text).toContain(result.reference);
      expect(full.Text).not.toContain(fields.message);
    }
    expect((await submit('contact', fields, key, randomUUID())).duplicate).toBe(true);
    await deliverContact(String(record!._id), 'test-repeat');
    const after = await fetch('http://127.0.0.1:8025/api/v1/messages').then((r) => r.json());
    expect(
      after.messages.filter((v: { Subject: string }) => v.Subject.includes(result.reference)),
    ).toHaveLength(2);
  });
  it('keeps failed email legs queued and retries only unsent legs under a delivery lease', async () => {
    const notification = vi
      .spyOn(mail, 'sendNotification')
      .mockRejectedValueOnce(new Error('SMTP down'));
    const acknowledgment = vi
      .spyOn(mail, 'sendAcknowledgment')
      .mockRejectedValueOnce(new Error('SMTP down'));
    let reference = '';
    try {
      const result = await submit(
        'contact',
        {
          name: 'Synthetic queued inquiry',
          email: 'queued-phase09@example.test',
          message: 'Synthetic SMTP outage',
          consent: true,
        },
        randomUUID(),
        randomUUID(),
      );
      reference = result.reference;
      expect(result).toMatchObject({
        notificationStatus: 'pending',
        acknowledgmentStatus: 'pending',
      });
    } finally {
      notification.mockRestore();
      acknowledgment.mockRestore();
    }
    const record = await ContactInquiry.findOne({ reference });
    expect(record).toBeTruthy();
    await retryContactEmails();
    expect(await ContactInquiry.findById(record!._id).lean()).toMatchObject({
      notificationStatus: 'sent',
      acknowledgmentStatus: 'sent',
    });
    await ContactInquiry.updateOne(
      { _id: record!._id },
      { $set: { notificationStatus: 'pending', deliveryLeaseUntil: new Date(Date.now() + 60000) } },
    );
    const spy = vi.spyOn(mail, 'sendNotification');
    try {
      await deliverContact(String(record!._id), 'lease-test');
      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });
  it('gates program publication, duplicate titles, scheduling, edits and archive', async () => {
    const draft = await createProgram(
      programDraftSchema.parse({
        title: 'Synthetic science program',
        slug: 'synthetic-science',
        category: 'intermediate',
        summary: 'Synthetic approved fixture',
        subjects: ['Physics'],
        sourceReference: source,
        developmentOnly: false,
        publishedAt: past,
      }),
    );
    expect(await getApprovedProgram(draft.slug)).toBeNull();
    const { id, version, state, ...fields } = draft;
    void state;
    const mutation = programMutationSchema.parse({
      ...fields,
      version,
      action: 'publish',
      confirmAccuracy: true,
    });
    await expect(updateProgram(id, mutation, { ...admin, role: 'Editor' })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
    const published = await updateProgram(id, mutation, admin);
    expect((await getProgramHub({ q: 'Physics', category: '', page: 1, limit: 9 })).total).toBe(1);
    expect((await getApprovedProgram(draft.slug))?.duration).toBe('');
    expect(JSON.stringify(await getApprovedProgram(draft.slug))).not.toContain(source);
    await expect(
      createProgram(
        programDraftSchema.parse({ title: 'synthetic SCIENCE program', slug: 'another-slug' }),
      ),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(updateProgram(id, mutation, admin)).rejects.toMatchObject({ code: 'CONFLICT' });
    const changed = await updateProgram(
      id,
      {
        ...fields,
        version: published.version,
        action: 'save-draft',
        confirmAccuracy: false,
        summary: 'Changed synthetic summary',
      },
      admin,
    );
    expect(await getApprovedProgram(draft.slug)).toBeNull();
    const {
      id: updatedId,
      version: updatedVersion,
      state: updatedState,
      ...updatedFields
    } = changed;
    void updatedId;
    void updatedState;
    const scheduled = await updateProgram(
      id,
      {
        ...updatedFields,
        version: updatedVersion,
        action: 'publish',
        confirmAccuracy: true,
        publishedAt: new Date(Date.now() + 86400000).toISOString(),
      },
      admin,
    );
    expect(await getApprovedProgram(draft.slug)).toBeNull();
    await archiveProgram(id, scheduled.version);
    expect((await Program.findById(id))?.state).toBe('archived');
  });
  it('withholds contact settings without an approver and exposes only valid reviewed channels', async () => {
    await SiteSetting.create({
      key: 'publicContact',
      value: { phone: '+92 300 0000000', coordinates: { latitude: 0, longitude: 0 } },
      needsVerification: false,
      approvedAt: new Date(),
    });
    expect(await approvedSetting('publicContact', contactSettingSchema)).toBeNull();
    await SiteSetting.updateOne({ key: 'publicContact' }, { $set: { approvedBy: admin._id } });
    expect((await approvedSetting('publicContact', contactSettingSchema))?.phone).toBe(
      '+92 300 0000000',
    );
  });
});
