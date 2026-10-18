import './environment';
import { connectDb } from '../src/lib/db/connection';
import { allModels, SiteSetting } from '../src/models';
const db = await connectDb();
try {
  for (const model of Object.values(allModels)) await model.createIndexes();
  await SiteSetting.updateOne(
    { key: 'admissions' },
    { $setOnInsert: { value: { enabled: false }, needsVerification: true } },
    { upsert: true },
  );
  console.log(
    'Indexes created; admissions remains unapproved. No institutional editorial data seeded.',
  );
} finally {
  await db.disconnect();
}
