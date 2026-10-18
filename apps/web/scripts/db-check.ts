import './environment';
import { connectDb } from '../src/lib/db/connection';
const start = Date.now();
try {
  const db = await connectDb();
  await db.connection.db!.admin().ping();
  console.log(JSON.stringify({ database: 'healthy', latencyMs: Date.now() - start }));
  await db.disconnect();
} catch {
  console.error(JSON.stringify({ database: 'unavailable', code: 'DATABASE_UNAVAILABLE' }));
  process.exitCode = 1;
}
