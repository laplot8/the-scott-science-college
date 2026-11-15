import 'server-only';
import { randomUUID } from 'node:crypto';
import { transaction } from '../db';
import { write, type Store, type Tx } from '../registry/store';
import { idSchema, localDate } from '../identity/policy';
import { SCHOOL, type Context } from '../identity/types';
import { AppError } from '../http';
import { audit } from '../platform';
import { activeAccounts, targets, validateAuthor, handlerUsers } from './service';
import type { Notice, Ticket, DeliveryJob, Notification, HandlerBinding } from './schema';
// Testable internal adapter boundary only. No SMTP/WhatsApp/network transport exists here.
export const internalAdapter = {
  async accept(_eventId: string) {
    void _eventId;
  },
};
async function validTicketUser(db: Store, t: Ticket, id: string, tx: Tx) {
  const account = (await activeAccounts(db, tx, [id])).find((a) => a.user._id === id);
  if (!account) return false;
  if (t.reporterId === id)
    return account.roles.some((r) =>
      r.grants.some((g) => g.action === 'ticket.read' && g.fields.includes('support')),
    );
  if (!t.assigneeIds.includes(id) || !(await handlerUsers(db, tx)).some((h) => h.user._id === id))
    return false;
  if (t.category === 'Academic' || t.category === 'Payroll')
    return !!(await db
      .collection<HandlerBinding>('supportHandlers')
      .findOne(
        { schoolId: SCHOOL, category: t.category, userId: id, active: true, syntheticOnly: true },
        { session: tx },
      ));
  return true;
}
export async function processJob(db: Store, tx: Tx, id: string) {
  const jobs = db.collection<DeliveryJob>('outboxEvents'),
    j = await jobs.findOne(
      { id, schoolId: SCHOOL, kind: { $in: ['notice-notify', 'ticket-notify'] } },
      { session: tx },
    );
  if (!j) throw new AppError('NOT_FOUND', 404);
  if (
    ['Completed', 'Cancelled'].includes(j.state) ||
    (j.state === 'Deferred' && j.nextAttemptAt && j.nextAttemptAt > new Date())
  )
    return { id, version: j.version, state: j.state, delivered: j.delivered, skipped: j.skipped };
  if (j.attempt >= 10)
    throw new AppError(
      'RETRY_LIMIT',
      409,
      'Local job reached10 attempts; operator review is required.',
    );
  let recipients: string[] = [],
    state: DeliveryJob['state'] = 'Completed',
    code: string | undefined,
    nextAttemptAt: Date | undefined;
  if (j.kind === 'notice-notify') {
    const n = await db
      .collection<Notice>('erpNotices')
      .findOne({ _id: j.resourceId, schoolId: SCHOOL }, { session: tx });
    if (!n || n.state !== 'Published' || n.version !== j.sourceVersion || n.end <= localDate())
      state = 'Cancelled';
    else if (n.start > localDate()) {
      state = 'Deferred';
      nextAttemptAt = new Date(`${n.start}T00:00:00+05:00`);
    } else
      try {
        await validateAuthor(db, n, tx);
        const live = await targets(db, n.audience, tx);
        recipients = j.recipients.filter((id) => live.includes(id));
      } catch (e) {
        if (!(e instanceof AppError && [403, 404, 409].includes(e.status))) throw e;
        state = 'Cancelled';
        code = 'SOURCE_AUTHORITY_CHANGED';
      }
  } else {
    const t = await db
      .collection<Ticket>('supportTickets')
      .findOne({ _id: j.resourceId, schoolId: SCHOOL }, { session: tx });
    if (!t) state = 'Cancelled';
    else
      for (const id of j.recipients) if (await validTicketUser(db, t, id, tx)) recipients.push(id);
  }
  let delivered = 0;
  if (state === 'Completed') {
    try {
      await internalAdapter.accept(j.id);
    } catch {
      state = 'Failed';
      code = 'INTERNAL_ADAPTER_UNAVAILABLE';
    }
    if (state === 'Completed')
      for (const recipientId of recipients) {
        const result = await db.collection<Notification>('erpNotifications').updateOne(
          { schoolId: SCHOOL, recipientId, sourceEventId: j.id },
          {
            $setOnInsert: {
              _id: randomUUID(),
              schoolId: SCHOOL,
              version: 1,
              recipientId,
              sourceEventId: j.id,
              kind: j.kind === 'notice-notify' ? 'Notice' : 'Ticket',
              resourceId: j.resourceId,
              createdAt: new Date(),
            },
          },
          { upsert: true, session: tx },
        );
        if (result.upsertedCount) delivered++;
      }
  }
  const next: DeliveryJob = {
    ...j,
    state,
    attempt: j.attempt + 1,
    version: j.version + 1,
    delivered: j.delivered + delivered,
    skipped: ['Completed', 'Cancelled'].includes(state)
      ? j.recipients.length - recipients.length
      : 0,
    ...(code ? { lastErrorCode: code } : {}),
    ...(nextAttemptAt ? { nextAttemptAt } : {}),
    ...(['Completed', 'Cancelled'].includes(state) ? { completedAt: new Date() } : {}),
  };
  if (!code) delete next.lastErrorCode;
  if (!nextAttemptAt) delete next.nextAttemptAt;
  await audit(
    db,
    {
      actorId: 'system:internal-notifications',
      action: 'communication.internal.delivery',
      resourceId: j.id,
      requestId: j.id,
      outcome: 'allowed',
    },
    tx,
  );
  await jobs.replaceOne({ _id: j._id, version: j.version }, next, { session: tx });
  return {
    id,
    version: next.version,
    state: next.state,
    delivered: next.delivered,
    skipped: next.skipped,
  };
}
export async function dispatchJob(context: Context, id: string, key: string) {
  idSchema.parse(id);
  return write(context, 'communication.dispatch', key, { id }, async (db, tx) =>
    processJob(db, tx, id),
  );
}
export async function dispatchPendingInternal() {
  return transaction(async (db, tx) => {
    const j = await db.collection<DeliveryJob>('outboxEvents').findOne(
      {
        schoolId: SCHOOL,
        kind: { $in: ['notice-notify', 'ticket-notify'] },
        $or: [
          { state: 'PendingInternal' },
          { state: 'Deferred', nextAttemptAt: { $lte: new Date() } },
        ],
      },
      { session: tx, sort: { createdAt: 1 } },
    );
    if (!j) return false;
    const lock = await db
      .collection<{ _id: string; sequence: number }>('registryLocks')
      .updateOne({ _id: SCHOOL }, { $inc: { sequence: 1 } }, { session: tx });
    if (!lock.modifiedCount) throw new AppError('MIGRATION_REQUIRED', 503);
    await processJob(db, tx, j.id);
    return true;
  });
}
