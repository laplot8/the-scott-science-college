import { endpoint, success } from '@/lib/http';
import { multipart } from '@/lib/private-submissions/uploads';
import { rateLimit } from '@/lib/rate-limit';
import { createTicket } from '@/services/support-tickets';
export const POST = endpoint(async (request, id) => {
  await rateLimit(request, 'support', 8);
  const { fields, file } = await multipart(request);
  const result = await createTicket(fields, file, request.headers.get('idempotency-key') ?? '');
  return success(result, id, result.duplicate ? 200 : 201);
});
