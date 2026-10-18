import './environment';
import { connectDb } from '../src/lib/db/connection';
import { AdmissionApplication } from '../src/models';
const db = await connectDb();
try {
  const due = await AdmissionApplication.countDocuments({
    contractVersion: 2,
    retentionReviewAt: { $lte: new Date() },
  });
  console.log(
    JSON.stringify({
      applicationsDueForAuthorizedRetentionReview: due,
      action:
        'Report only. Follow the approved retention, disposal and backup policy. No records changed.',
    }),
  );
} finally {
  await db.disconnect();
}
