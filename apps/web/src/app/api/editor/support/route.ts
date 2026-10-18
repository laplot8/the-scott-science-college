import { z } from '@/lib/validation/runtime';
import { body, endpoint, success } from '@/lib/http';
import { requirePrivateAccess } from '@/lib/auth/session';
import { supportRecords, updateTicket } from '@/services/support-tickets';
import { ticketUpdateSchema } from '@/lib/private-submissions/contracts';
import { rateLimit } from '@/lib/rate-limit';
export const GET = endpoint(async (request, id) => {
  const actor = await requirePrivateAccess('support');
  const reference = z
    .string()
    .max(50)
    .parse(new URL(request.url).searchParams.get('reference') ?? '');
  return success(await supportRecords(actor._id, reference), id);
});
export const PATCH = endpoint(async (request, id) => {
  const actor = await requirePrivateAccess('support');
  const input = await body(request, ticketUpdateSchema);
  await rateLimit(request, 'support-review', 30);
  return success(await updateTicket(input, actor), id);
});
