import { cookies } from 'next/headers';
import { endpoint, success } from '@/lib/http';
import { supportStatus } from '@/services/support-tickets';
import { AppError } from '@/lib/errors';
import { rateLimit } from '@/lib/rate-limit';
export const GET = endpoint(async (request, id) => {
  if (new URL(request.url).search)
    throw new AppError(
      'VALIDATION_ERROR',
      422,
      'Ticket references are not accepted for public lookup.',
    );
  await rateLimit(request, 'support-status', 30);
  return success(await supportStatus((await cookies()).get('scott_support')?.value ?? ''), id);
});
