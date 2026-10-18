import './environment';
import { connectDb } from '../src/lib/db/connection';
import { SupportTicket } from '../src/models';
import { sendNotification } from '../src/lib/email';
import { retryContactEmails } from '../src/services/contact-delivery';
import { retryAdmissionEmails } from '../src/services/admission-delivery';
import { retryTrackingCodes } from '../src/services/admission-tracking';
import { JobApplication } from '../src/models/private-submissions';
import { deliverJob } from '../src/services/job-applications';
import { deliverSupport } from '../src/services/support-tickets';
const db = await connectDb();
try {
  await retryContactEmails();
  await retryAdmissionEmails();
  await retryTrackingCodes();
  for (const row of await SupportTicket.find({
    contractVersion: 2,
    'events.notificationStatus': 'pending',
  })
    .limit(50)
    .sort({ createdAt: 1 }))
    await deliverSupport(row.reference);
  for (const row of await JobApplication.find({ acknowledgmentStatus: 'pending' })
    .limit(50)
    .sort({ createdAt: 1 }))
    await deliverJob(row.reference);
  for (const [kind, model] of Object.entries({
    support: SupportTicket,
  })) {
    for (const record of await model
      .find({ contractVersion: { $ne: 2 }, notificationStatus: 'pending' })
      .sort({ createdAt: 1 })
      .limit(50)) {
      await sendNotification(kind, record.reference);
      record.notificationStatus = 'sent';
      record.notificationSentAt = new Date();
      await record.save();
    }
  }
  console.log('Pending local notifications processed.');
} finally {
  await db.disconnect();
}
