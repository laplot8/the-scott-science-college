import 'server-only';
import { AdmissionApplication } from '@/models';
import { connectDb } from '@/lib/db/connection';
import { sendAdmissionAcknowledgment, sendNotification } from '@/lib/email';
import { logEvent } from '@/lib/logging';
export async function deliverAdmission(id: string, requestId: string) {
  await connectDb();
  const record = await AdmissionApplication.findOneAndUpdate(
    { _id: id, $or: [{ deliveryLeaseUntil: null }, { deliveryLeaseUntil: { $lte: new Date() } }] },
    { $set: { deliveryLeaseUntil: new Date(Date.now() + 60000) } },
    { returnDocument: 'after' },
  ).select('+email');
  if (!record) return;
  try {
    if (record.notificationStatus !== 'sent') {
      try {
        await sendNotification('admission', record.reference);
        await AdmissionApplication.updateOne(
          { _id: record._id },
          { $set: { notificationStatus: 'sent', notificationSentAt: new Date() } },
        );
      } catch {
        logEvent('admission_notification_pending', { requestId, code: 'SMTP_UNAVAILABLE' });
      }
    }
    if (record.get('acknowledgmentStatus') !== 'sent') {
      try {
        await sendAdmissionAcknowledgment(record.email!, record.reference);
        await AdmissionApplication.updateOne(
          { _id: record._id },
          { $set: { acknowledgmentStatus: 'sent', acknowledgmentSentAt: new Date() } },
        );
      } catch {
        logEvent('admission_acknowledgment_pending', { requestId, code: 'SMTP_UNAVAILABLE' });
      }
    }
  } finally {
    await AdmissionApplication.updateOne(
      { _id: record._id },
      { $unset: { deliveryLeaseUntil: 1 } },
    );
  }
}
export async function retryAdmissionEmails() {
  await connectDb();
  for (const row of await AdmissionApplication.find({
    contractVersion: 2,
    $or: [{ notificationStatus: 'pending' }, { acknowledgmentStatus: 'pending' }],
  })
    .select('_id')
    .limit(50)
    .sort({ createdAt: 1 }))
    await deliverAdmission(String(row._id), 'local-email-retry');
}
