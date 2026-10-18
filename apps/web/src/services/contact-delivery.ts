import 'server-only';
import { ContactInquiry } from '@/models';
import { connectDb } from '@/lib/db/connection';
import { sendNotification, sendAcknowledgment } from '@/lib/email';
import { logEvent } from '@/lib/logging';
export async function deliverContact(id: string, requestId: string) {
  await connectDb();
  // One bounded delivery attempt per inquiry. A crashed worker's lease expires.
  const now = new Date();
  const record = await ContactInquiry.findOneAndUpdate(
    { _id: id, $or: [{ deliveryLeaseUntil: null }, { deliveryLeaseUntil: { $lte: now } }] },
    { $set: { deliveryLeaseUntil: new Date(now.getTime() + 60000) } },
    { returnDocument: 'after' },
  ).select('+email');
  if (!record) return;
  try {
    if (record.notificationStatus !== 'sent') {
      try {
        await sendNotification('contact', record.reference);
        await ContactInquiry.updateOne(
          { _id: record._id },
          { $set: { notificationStatus: 'sent', notificationSentAt: new Date() } },
        );
      } catch {
        logEvent('notification_pending', { requestId, code: 'SMTP_UNAVAILABLE' });
      }
    }
    if (record.get('acknowledgmentStatus') !== 'sent') {
      try {
        await sendAcknowledgment(record.email!, record.reference);
        await ContactInquiry.updateOne(
          { _id: record._id },
          { $set: { acknowledgmentStatus: 'sent', acknowledgmentSentAt: new Date() } },
        );
      } catch {
        logEvent('acknowledgment_pending', { requestId, code: 'SMTP_UNAVAILABLE' });
      }
    }
  } finally {
    await ContactInquiry.updateOne({ _id: record._id }, { $unset: { deliveryLeaseUntil: 1 } });
  }
}
export async function retryContactEmails(limit = 50) {
  await connectDb();
  const records = await ContactInquiry.find({
    $or: [{ notificationStatus: 'pending' }, { acknowledgmentStatus: 'pending' }],
  })
    .select('_id')
    .sort({ createdAt: 1 })
    .limit(Math.min(limit, 50));
  for (const record of records) await deliverContact(String(record._id), 'local-email-retry');
  return records.length;
}
