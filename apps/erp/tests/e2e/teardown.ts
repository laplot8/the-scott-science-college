import mongoose from 'mongoose';
export default async function teardown() {
  if (
    process.env.ERP_MODE !== 'LOCAL_TEST' ||
    process.env.ERP_DATABASE_NAME !== 'scott_erp_test_e2e'
  )
    throw new Error('E2E cleanup boundary refused');
  const client = await new mongoose.mongo.MongoClient(process.env.ERP_MONGODB_URI!).connect();
  try {
    const db = client.db('scott_erp_test_e2e');
    await db
      .collection('users')
      .updateMany(
        { schoolId: 'scott-local-demo' },
        { $set: { enabled: false }, $inc: { authorizationVersion: 1 } },
      );
    await db.collection('sessions').deleteMany({ schoolId: 'scott-local-demo' });
  } finally {
    await client.close();
  }
}
