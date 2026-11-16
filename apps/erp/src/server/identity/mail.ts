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
    const c = config();
    if (!/\.(test|invalid)$/.test(payload.email) && c.ERP_EXTERNAL_SENDS_ENABLED !== 'true') {
      throw new Error('EXTERNAL_DESTINATION_DISABLED');
    }
    const isSecurePort = c.ERP_MAIL_PORT === 465 || c.ERP_MAIL_SECURE === 'true';
    const transport = nodemailer.createTransport({
      host: c.ERP_MAIL_HOST,
      port: c.ERP_MAIL_PORT,
      secure: isSecurePort,
      ...(c.ERP_MAIL_USER && c.ERP_MAIL_PASSWORD
        ? {
            auth: {
              user: c.ERP_MAIL_USER,
              pass: c.ERP_MAIL_PASSWORD,
            },
          }
        : {}),
      requireTLS: c.ERP_MODE === 'PRODUCTION',
      connectionTimeout: 5000,
      socketTimeout: 10000,
    });
    const fromAddress =
      c.ERP_MODE === 'PRODUCTION'
        ? 'Scott College ERP <no-reply@scottcollege.edu.pk>'
        : 'Scott ERP <erp@scott.test>';
    const messageDomain =
      c.ERP_MODE === 'PRODUCTION' ? 'scottcollege.edu.pk' : 'erp.scott.test';
    await transport.sendMail({
      from: fromAddress,
      to: payload.email,
      subject:
        c.ERP_MODE === 'PRODUCTION'
          ? 'The Scott Science College ERP Password Reset'
          : 'Local Scott ERP password reset',
      messageId: `<${job.id}@${messageDomain}>`,
      text:
        c.ERP_MODE === 'PRODUCTION'
          ? `A password reset was requested for your Scott College ERP account. This link expires in 15 minutes.\n${c.ERP_APP_ORIGIN}/reset-password#token=${payload.token}\nIf you did not request this reset, please contact the IT Administrator immediately.`
          : `Synthetic local ERP only. This link expires in 15 minutes.\n${c.ERP_APP_ORIGIN}/reset-password#token=${payload.token}`,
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

export async function dispatchWelcomeMail(id?: string) {
  const db = await database(),
    now = new Date(),
    lease = randomUUID();
  const job = await db.collection('outboxEvents').findOneAndUpdate(
    {
      ...(id ? { id } : {}),
      kind: 'welcome-account',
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
      displayName: string;
      rollNumber: string;
      temporaryPassword?: string;
    };
    const c = config();
    if (!/\.(test|invalid)$/.test(payload.email) && c.ERP_EXTERNAL_SENDS_ENABLED !== 'true') {
      throw new Error('EXTERNAL_DESTINATION_DISABLED');
    }
    const isSecurePort = c.ERP_MAIL_PORT === 465 || c.ERP_MAIL_SECURE === 'true';
    const transport = nodemailer.createTransport({
      host: c.ERP_MAIL_HOST,
      port: c.ERP_MAIL_PORT,
      secure: isSecurePort,
      ...(c.ERP_MAIL_USER && c.ERP_MAIL_PASSWORD
        ? {
            auth: {
              user: c.ERP_MAIL_USER,
              pass: c.ERP_MAIL_PASSWORD,
            },
          }
        : {}),
      requireTLS: c.ERP_MODE === 'PRODUCTION',
      connectionTimeout: 5000,
      socketTimeout: 10000,
    });
    const fromAddress =
      c.ERP_MODE === 'PRODUCTION'
        ? 'Scott College ERP <no-reply@scottcollege.edu.pk>'
        : 'Scott ERP <erp@scott.test>';
    const messageDomain =
      c.ERP_MODE === 'PRODUCTION' ? 'scottcollege.edu.pk' : 'erp.scott.test';
    await transport.sendMail({
      from: fromAddress,
      to: payload.email,
      subject:
        c.ERP_MODE === 'PRODUCTION'
          ? 'Welcome to The Scott Science College Digital Portal'
          : 'Welcome to Scott Science College Portal (Local)',
      messageId: `<${job.id}@${messageDomain}>`,
      text:
        `Dear ${payload.displayName},\n\n` +
        `Welcome to The Scott Science College. Your student portal access has been provisioned.\n\n` +
        `Portal URL: ${c.ERP_APP_ORIGIN}\n` +
        `Roll Number / Username: ${payload.rollNumber}\n` +
        (payload.temporaryPassword ? `Temporary Password: ${payload.temporaryPassword}\n` : '') +
        `\nFor security reasons, please change your temporary password upon your first login.\n\n` +
        `The Scott Science College Administration`,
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
