import mongoose from 'mongoose';
import { state, uri, assertTarget } from './local.mjs';
const name = process.env.ERP_DATABASE_NAME ?? '';
assertTarget(name, process.env.ERP_MODE);
if (process.env.ERP_RESET_CONFIRM !== name || !process.argv.includes('--confirm-local-reset'))
  throw new Error('EXPLICIT_LOCAL_RESET_CONFIRMATION_REQUIRED');
// Uses a per-database identity, never a root credential; cannot access website databases.
const client = await new mongoose.mongo.MongoClient(uri(state(), name, 'migrator')).connect();
try {
  const db = client.db(name);
  for (const { name: collection } of await db.listCollections().toArray())
    if (!['migrations', 'auditEvents'].includes(collection))
      await db.collection(collection).deleteMany({});
  console.log('Explicit local synthetic reset complete; schema and audit retained.');
} finally {
  await client.close();
}
