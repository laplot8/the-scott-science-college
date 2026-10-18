import './environment';
import { z } from 'zod';
import { connectDb } from '../src/lib/db/connection';
import { ContactInquiry, AdmissionApplication, SupportTicket } from '../src/models';
import { JobApplication, PrivateAccessAudit } from '../src/models/private-submissions';
const before = z.iso
  .datetime({ offset: true })
  .optional()
  .parse(process.env.RETENTION_REVIEW_BEFORE);
const db = await connectDb();
try {
  const filter = before ? { createdAt: { $lt: new Date(before) } } : {},
    counts: Record<string, number> = {};
  for (const [name, model] of [
    ['contact', ContactInquiry],
    ['admissions', AdmissionApplication],
    ['support', SupportTicket],
    ['recruitment', JobApplication],
    ['privateAccessAudit', PrivateAccessAudit],
  ] as const)
    counts[name] = await model.collection.countDocuments(filter);
  console.log(
    JSON.stringify({
      counts,
      cutoff: before ?? 'not specified — all records counted',
      action:
        'Report only. Obtain institutional retention/disposal and backup approval before any redaction or deletion. No records changed.',
    }),
  );
} finally {
  await db.disconnect();
}
