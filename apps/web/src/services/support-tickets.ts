import 'server-only';
import { randomBytes, randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import { SupportTicket, EditorialUser } from '@/models';
import { PrivateAccessAudit, SupportSession } from '@/models/private-submissions';
import { connectDb } from '@/lib/db/connection';
import { digest } from '@/lib/auth/crypto';
import { AppError } from '@/lib/errors';
import { sendPrivateEmail } from '@/lib/email';
import { logEvent } from '@/lib/logging';
import {
  ticketSchema,
  ticketUpdateSchema,
  ticketTransitions,
  type TicketStatus,
  type PublicTicket,
  type StaffTicket,
} from '@/lib/private-submissions/contracts';
import { screenshotUpload } from '@/lib/private-submissions/screenshot';
import { supportUrl, verifySupportLink } from '@/lib/private-submissions/support-links';
type Row = InstanceType<typeof SupportTicket>;
type Event = {
  id: string;
  type: 'status' | 'public_reply' | 'internal_note' | 'assignment';
  at: Date;
  body?: string;
  status?: TicketStatus;
  actorId?: Types.ObjectId;
  assignedTo?: Types.ObjectId | null;
  notificationStatus: 'none' | 'pending' | 'sent';
};
const eventsOf = (row: Row) => row.get('events') as Event[];
export function publicTicket(row: Row): PublicTicket {
  return {
    reference: row.reference,
    subject: row.get('subject') as string,
    category: row.get('category') as string,
    status: row.status,
    events: eventsOf(row)
      .filter((e) => e.type === 'status' || e.type === 'public_reply')
      .map((e) => ({
        id: e.id,
        type: e.type,
        at: e.at.toISOString(),
        body: e.body ?? '',
        ...(e.status ? { status: e.status } : {}),
      })),
  };
}
function staffTicket(row: Row): StaffTicket {
  return {
    ...publicTicket(row),
    version: row.get('reviewVersion') as number,
    assignedTo: row.get('assignedTo') ? String(row.get('assignedTo')) : null,
    name: row.name ?? '',
    email: row.email ?? '',
    phone: row.phone ?? '',
    message: row.message ?? '',
    hasScreenshot: row.get('hasScreenshot') === true,
    events: eventsOf(row).map((e) => ({
      id: e.id,
      type: e.type,
      at: e.at.toISOString(),
      body: e.body ?? '',
      status: e.status,
      actorId: e.actorId ? String(e.actorId) : undefined,
      assignedTo: e.assignedTo ? String(e.assignedTo) : null,
    })),
  };
}
export async function deliverSupport(reference: string) {
  await connectDb();
  const lease = new Date(Date.now() + 60000);
  const row = await SupportTicket.findOneAndUpdate(
    {
      reference,
      contractVersion: 2,
      'events.notificationStatus': 'pending',
      $or: [{ deliveryLeaseUntil: null }, { deliveryLeaseUntil: { $lte: new Date() } }],
    },
    { $set: { deliveryLeaseUntil: lease } },
    { returnDocument: 'after' },
  ).select('+email +events');
  if (!row) return;
  try {
    for (const event of eventsOf(row).filter((e) => e.notificationStatus === 'pending')) {
      try {
        await sendPrivateEmail(row.email!, {
          subject: `Website ticket ${event.status === 'received' ? 'received' : 'updated'}: ${row.reference}`,
          text: `Your website ticket ${event.status === 'received' ? 'was saved' : 'has an update'}.\nReference: ${row.reference}\nOpen your private follow-up link (valid for 14 days):\n${supportUrl(row.reference)}\nAnyone with this link can read your ticket status and public replies. Keep it private. Your description, contact information, screenshot and internal notes are not repeated here. This is not an admission decision or a promised response time.`,
        });
        await SupportTicket.updateOne(
          { _id: row._id, deliveryLeaseUntil: lease, 'events.id': event.id },
          { $set: { 'events.$.notificationStatus': 'sent' } },
        );
      } catch {
        logEvent('support_email_pending', { code: 'SMTP_UNAVAILABLE' });
      }
    }
  } finally {
    await SupportTicket.updateOne(
      { _id: row._id, deliveryLeaseUntil: lease },
      { $unset: { deliveryLeaseUntil: 1 } },
    );
  }
}
export async function createTicket(raw: unknown, file: File | undefined, key: string) {
  const input = ticketSchema.parse(raw);
  if (!/^[a-zA-Z0-9_-]{16,128}$/.test(key))
    throw new AppError('VALIDATION_ERROR', 422, 'Provide a valid Idempotency-Key.');
  const screenshot = await screenshotUpload(file);
  await connectDb();
  const idempotencyKey = digest(`ticket:${key}`),
    payloadHash = digest(JSON.stringify(input) + (screenshot?.sha256 ?? ''));
  async function receipt(row: Row, duplicate: boolean) {
    if (row.payloadHash !== payloadHash)
      throw new AppError(
        'CONFLICT',
        409,
        'This request key has already been used for different data.',
      );
    await deliverSupport(row.reference);
    const saved = await SupportTicket.findById(row._id).select('+events');
    return {
      reference: row.reference,
      acknowledgmentStatus: eventsOf(saved!).some((e) => e.notificationStatus === 'pending')
        ? 'pending'
        : 'sent',
      duplicate,
    };
  }
  const existing = await SupportTicket.findOne({ idempotencyKey }).select('+payloadHash');
  if (existing) return receipt(existing, true);
  try {
    const { website, ...personal } = input;
    void website;
    const row = new SupportTicket({
      ...personal,
      reference: `TKT-${randomUUID()}`,
      idempotencyKey,
      fingerprint: idempotencyKey,
      payloadHash,
    });
    row.set({
      contractVersion: 2,
      screenshot,
      hasScreenshot: !!screenshot,
      consentAt: new Date(),
      events: [
        {
          id: randomUUID(),
          type: 'status',
          status: 'received',
          at: new Date(),
          notificationStatus: 'pending',
        },
      ],
    });
    await row.save();
    return receipt(row, false);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
      const row = await SupportTicket.findOne({ idempotencyKey }).select('+payloadHash');
      if (row) return receipt(row, true);
    }
    throw error;
  }
}
export async function openSupportSession(token: string) {
  const claims = verifySupportLink(token);
  await connectDb();
  const row = await SupportTicket.findOne({ reference: claims.reference, contractVersion: 2 });
  if (!row)
    throw new AppError('VERIFICATION_FAILED', 422, 'This follow-up link is invalid or expired.');
  const session = randomBytes(48).toString('hex'),
    expires = new Date(Math.min(claims.expires, Date.now() + 3600000));
  await SupportSession.create({
    tokenHash: digest(session),
    ticketId: row._id,
    expiresAt: expires,
  });
  return { session, expires };
}
export async function supportStatus(token: string) {
  if (!/^[a-f0-9]{96}$/.test(token))
    throw new AppError(
      'UNAUTHORIZED',
      401,
      'Open the private follow-up link from your ticket email.',
    );
  await connectDb();
  const session = await SupportSession.findOne({
    tokenHash: digest(token),
    expiresAt: { $gt: new Date() },
  });
  const row = session
    ? await SupportTicket.findOne({ _id: session.ticketId, contractVersion: 2 }).select(
        '+subject +events',
      )
    : null;
  if (!row)
    throw new AppError(
      'UNAUTHORIZED',
      401,
      'Your follow-up session has expired. Open your emailed link again.',
    );
  return publicTicket(row);
}
export async function supportRecords(actorId: Types.ObjectId, reference: string) {
  await connectDb();
  const reviewers = (
    await EditorialUser.find({ enabled: true, supportAccess: true })
      .select('_id displayName')
      .limit(100)
  ).map((u) => ({ id: String(u._id), name: u.displayName }));
  if (!reference)
    return {
      reviewers,
      items: (
        await SupportTicket.find({ contractVersion: 2 })
          .select('+subject')
          .sort({ createdAt: -1, _id: -1 })
          .limit(50)
      ).map((row) => ({
        reference: row.reference,
        subject: row.get('subject') as string,
        status: row.status,
        createdAt: row.createdAt.toISOString(),
      })),
    };
  const row = await SupportTicket.findOne({ reference, contractVersion: 2 }).select(
    '+name +email +phone +message +subject +events +assignedTo',
  );
  if (!row) throw new AppError('NOT_FOUND', 404, 'Ticket not found.');
  await PrivateAccessAudit.create({ actorId, reference, action: 'support-detail-read' });
  return { reviewers, ticket: staffTicket(row) };
}
export async function updateTicket(
  raw: unknown,
  actor: { _id: Types.ObjectId; supportAccess?: boolean },
) {
  if (!actor.supportAccess)
    throw new AppError('FORBIDDEN', 403, 'Confidential support access is required.');
  const input = ticketUpdateSchema.parse(raw);
  await connectDb();
  const row = await SupportTicket.findOne({
    reference: input.reference,
    contractVersion: 2,
  }).select('+events +assignedTo');
  if (!row) throw new AppError('NOT_FOUND', 404, 'Ticket not found.');
  if (row.get('reviewVersion') !== input.version)
    throw new AppError('CONFLICT', 409, 'Ticket changed. Reload before updating.');
  const statusChanged = row.status !== input.status,
    assigned = row.get('assignedTo') ? String(row.get('assignedTo')) : null,
    assignmentChanged = assigned !== input.assignedTo;
  if (statusChanged && !ticketTransitions[row.status as TicketStatus].includes(input.status))
    throw new AppError('VALIDATION_ERROR', 422, 'This status transition is not allowed.');
  if (
    input.assignedTo &&
    !(await EditorialUser.exists({ _id: input.assignedTo, enabled: true, supportAccess: true }))
  )
    throw new AppError(
      'VALIDATION_ERROR',
      422,
      'Assign only an enabled confidential support reviewer.',
    );
  const events: Event[] = [];
  const at = new Date();
  const add = (event: Pick<Event, 'type'> & Partial<Event>) =>
    events.push({ id: randomUUID(), at, actorId: actor._id, notificationStatus: 'none', ...event });
  if (statusChanged)
    add({
      type: 'status',
      status: input.status,
      notificationStatus: input.publicReply ? 'none' : 'pending',
    });
  if (assignmentChanged)
    add({
      type: 'assignment',
      assignedTo: input.assignedTo ? new Types.ObjectId(input.assignedTo) : null,
    });
  if (input.internalNote) add({ type: 'internal_note', body: input.internalNote });
  if (input.publicReply)
    add({ type: 'public_reply', body: input.publicReply, notificationStatus: 'pending' });
  if (!events.length)
    throw new AppError(
      'VALIDATION_ERROR',
      422,
      'Change a status or assignment, or add a note or reply.',
    );
  if (eventsOf(row).length + events.length > 200)
    throw new AppError(
      'CONFLICT',
      409,
      'This ticket has reached its history limit. Arrange confidential follow-up.',
    );
  const updated = await SupportTicket.findOneAndUpdate(
    { _id: row._id, reviewVersion: input.version },
    {
      $set: { status: input.status, assignedTo: input.assignedTo },
      $inc: { reviewVersion: 1 },
      $push: { events: { $each: events } },
    },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updated) throw new AppError('CONFLICT', 409, 'Ticket changed. Reload before updating.');
  await deliverSupport(row.reference);
  return supportRecords(actor._id, row.reference);
}
