import { body, endpoint, success } from '@/lib/http';
import { contactSchema } from '@/lib/validation';
import { rateLimit } from '@/lib/rate-limit';
import { submit } from '@/services/submissions';
export const POST = endpoint(async (request, id) => {
  const data = await body(request, contactSchema);
  await rateLimit(request, 'contact');
  const { website, ...fields } = data;
  void website;
  const result = await submit('contact', fields, request.headers.get('idempotency-key') ?? '', id);
  return success(result, id, result.duplicate ? 200 : 201);
});
