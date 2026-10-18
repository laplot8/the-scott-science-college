import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import { SupportTicket, EditorialUser } from '@/models';
import { SupportSession } from '@/models/private-submissions';
import {
  createTicket,
  updateTicket,
  openSupportSession,
  supportStatus,
  deliverSupport,
  supportRecords,
} from '@/services/support-tickets';
import { signSupportLink } from '@/lib/private-submissions/support-links';
import * as email from '@/lib/email';
import { screenshotPng } from '../fixtures/private';
process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/scott_support_test_${Date.now()}`;
const actor = { _id: new Types.ObjectId(), supportAccess: true };
const input = {
  category: 'website-bug',
  subject: 'Synthetic website bug',
  message: 'Synthetic website issue on the contact page for local testing.',
  email: 'support-integration@example.test',
  consent: true,
};
let reference: string, session: string;
describe('Audited private website tickets', () => {
  beforeAll(async () => {
    await connectDb();
    await SupportTicket.createIndexes();
    await SupportSession.createIndexes();
    await EditorialUser.create({
      _id: actor._id,
      email: 'support-reviewer@example.test',
      displayName: 'Synthetic support reviewer',
      role: 'Editor',
      supportAccess: true,
      enabled: true,
      passwordHash: 'not-a-real-login-hash',
    });
  });
  afterAll(async () => {
    await EditorialUser.updateOne({ _id: actor._id }, { $set: { enabled: false } });
    await (await connectDb()).disconnect();
  });
  it('persists an anonymous-name ticket once, hides fields/files and restricts follow-up to signed claims', async () => {
    const key = crypto.randomUUID(),
      png = () =>
        new File([new Uint8Array(screenshotPng(true))], 'screen.png', { type: 'image/png' });
    const [a, b] = await Promise.all([
      createTicket(input, png(), key),
      createTicket(input, png(), key),
    ]);
    expect(a.reference).toBe(b.reference);
    reference = a.reference;
    expect(await SupportTicket.countDocuments()).toBe(1);
    const row = await SupportTicket.findOne().lean();
    expect(row?.email).toBeUndefined();
    expect(row).not.toHaveProperty('screenshot');
    expect(row).not.toHaveProperty('events');
    await expect(
      createTicket({ ...input, subject: 'Changed synthetic subject' }, png(), key),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    session = (await openSupportSession(signSupportLink(reference))).session;
    expect((await supportStatus(session)).status).toBe('received');
    await expect(supportStatus(reference)).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
  it('audits assignment, internal notes and public replies while isolating the visitor DTO', async () => {
    await updateTicket(
      {
        reference,
        version: 0,
        status: 'in_progress',
        assignedTo: String(actor._id),
        internalNote: 'PRIVATE synthetic internal note',
        publicReply: 'Synthetic public reply for this visitor.',
      },
      actor,
    );
    const dto = await supportStatus(session);
    expect(dto.status).toBe('in_progress');
    expect(JSON.stringify(dto)).toContain('Synthetic public reply');
    expect(JSON.stringify(dto)).not.toContain('PRIVATE');
    for (const key of ['actorId', 'assignedTo', 'email', 'phone', 'screenshot', 'internal_note'])
      expect(JSON.stringify(dto)).not.toContain(key);
    const staff = await supportRecords(actor._id, reference);
    expect(JSON.stringify(staff)).toContain('PRIVATE synthetic internal note');
    const row = await SupportTicket.findOne({ reference }).select('+events');
    expect(
      row
        ?.get('events')
        .every(
          (event: { type: string; actorId?: Types.ObjectId }) =>
            (event.type === 'status' && !event.actorId) ||
            String(event.actorId) === String(actor._id),
        ),
    ).toBe(true);
    const changes = await Promise.allSettled([
      updateTicket(
        {
          reference,
          version: 1,
          status: 'resolved',
          assignedTo: String(actor._id),
          internalNote: 'First competing update',
        },
        actor,
      ),
      updateTicket(
        {
          reference,
          version: 1,
          status: 'resolved',
          assignedTo: String(actor._id),
          internalNote: 'Second competing update',
        },
        actor,
      ),
    ]);
    expect(changes.filter((v) => v.status === 'fulfilled')).toHaveLength(1);
    expect(changes.filter((v) => v.status === 'rejected')).toHaveLength(1);
    await expect(
      updateTicket({ reference, version: 2, status: 'received', assignedTo: null }, actor),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await updateTicket({ reference, version: 2, status: 'closed', assignedTo: null }, actor);
    await updateTicket({ reference, version: 3, status: 'in_progress', assignedTo: null }, actor);
    await updateTicket(
      { reference, version: 4, status: 'awaiting_information', assignedTo: null },
      actor,
    );
    await updateTicket({ reference, version: 5, status: 'resolved', assignedTo: null }, actor);
    await expect(
      updateTicket(
        { reference, version: 6, status: 'closed', assignedTo: new Types.ObjectId().toString() },
        actor,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });
  it('retains tickets and event notifications across SMTP failure and supports durable retry', async () => {
    const spy = vi
      .spyOn(email, 'sendPrivateEmail')
      .mockRejectedValueOnce(new Error('Synthetic SMTP outage'));
    const result = await createTicket(
      { ...input, email: 'support-retry@example.test' },
      undefined,
      crypto.randomUUID(),
    );
    spy.mockRestore();
    expect(result.acknowledgmentStatus).toBe('pending');
    await deliverSupport(result.reference);
    const row = await SupportTicket.findOne({ reference: result.reference }).select('+events');
    expect(row?.get('events')[0].notificationStatus).toBe('sent');
    await expect(
      updateTicket(
        { reference: result.reference, version: 0, status: 'in_progress', assignedTo: null },
        { ...actor, supportAccess: false },
      ),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
