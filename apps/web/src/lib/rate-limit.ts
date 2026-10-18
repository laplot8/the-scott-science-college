import 'server-only';
import { RateBucket } from '@/models';
import { connectDb } from './db/connection';
import { digest } from './auth/crypto';
import { env } from './env';
import { AppError } from './errors';
export async function rateLimit(request: Request, scope: string, max = 10, identity = '') {
  await connectDb();
  const ip = env().TRUST_PROXY
    ? (request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown')
    : 'local';
  const window = Math.floor(Date.now() / 60000);
  const key = digest(`${scope}:${ip}:${identity}:${window}`);
  const bucket = await RateBucket.findOneAndUpdate(
    { key },
    { $inc: { hits: 1 }, $setOnInsert: { expiresAt: new Date((window + 2) * 60000) } },
    { upsert: true, returnDocument: 'after' },
  );
  if (!bucket || bucket.hits > max)
    throw new AppError('RATE_LIMITED', 429, 'Too many requests. Please try again in a minute.');
}
