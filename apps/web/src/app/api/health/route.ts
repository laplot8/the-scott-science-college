import { endpoint, success } from '@/lib/http';
import { connectDb } from '@/lib/db/connection';
import { AppError } from '@/lib/errors';
export const dynamic = 'force-dynamic';
export const GET = endpoint(async (_request, id) => {
  const db = await connectDb();
  if (!db.connection.db)
    throw new AppError('DATABASE_UNAVAILABLE', 503, 'Database is unavailable.');
  await db.connection.db.admin().ping();
  return success({ app: 'healthy', database: 'healthy' }, id);
});
