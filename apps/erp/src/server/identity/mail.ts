import 'server-only';
import nodemailer from 'nodemailer';
import { randomUUID } from 'node:crypto';
import { config } from '../config';
import { database } from '../db';
import { decrypt } from './crypto';
export async function dispatchResetMail(id?: string) {
  const db = await database(),
    now = new Date(),
    lease = randomUUID();
  const job = await db.collection('outboxEvents').findOneAndUpdate(
    {
      ...(id ? { id } : {}),
      kind: 'password-reset',
      attempt: { $lt: 3 },
      $or: [
        { state: 'Pending', nextAttemptAt: { $lte: now } },
        { state: 'Processing', leaseUntil: { $lt: now } },
      ],
    },
    {
      $set: { state: 'Processing', lease, leaseUntil: new Date(Date.now() + 30000) },
      $inc: { attempt: 1 },
    },
    { returnDocument: 'after' },
  );
  if (!job) return false;
  try {
    const payload = JSON.parse(decrypt(String(job.payloadEncrypted))) as {
      email: string;
      token: string;
    };
    if (!/\.(test|invalid)$/.test(payload.email)) throw new Error('EXTERNAL_DESTINATION_DISABLED');
    const c = config();
    const transport = nodemailer.createTransport({
      host: c.ERP_MAIL_HOST,
      port: c.ERP_MAIL_PORT,
      secure: false,
      connectionTimeout: 3000,
      socketTimeout: 5000,
    });
    await transport.sendMail({
      from: 'Scott ERP <erp@scott.test>',
      to: payload.email,
      subject: 'Local Scott ERP password reset',
      messageId: `<${job.id}@erp.scott.test>`,
      text: `Synthetic local ERP only. This link expires in 15 minutes.\n${c.ERP_APP_ORIGIN}/reset-password#token=${payload.token}\nMFA remains required after a password reset.`,
    });
    await db.collection('outboxEvents').updateOne(
      { _id: job._id, lease, state: 'Processing' },
      {
        $set: { state: 'DeliveredToLocalSink', completedAt: new Date() },
        $unset: { payloadEncrypted: '', leaseUntil: '', lease: '' },
      },
    );
    return true;
  } catch {
    await db.collection('outboxEvents').updateOne(
      { _id: job._id, lease, state: 'Processing' },
      {
        $set: {
          state: job.attempt >= 3 ? 'Failed' : 'Pending',
          nextAttemptAt: new Date(Date.now() + 60000),
          lastErrorCode: 'LOCAL_MAIL_UNAVAILABLE',
        },
        $unset: { lease: '', leaseUntil: '' },
      },
    );
    return false;
  }
}
