import { body, endpoint, success } from '@/lib/http';
import { applicationSchema } from '@/lib/admissions/contracts';
import { rateLimit } from '@/lib/rate-limit';
import { submitApplication } from '@/services/admission-applications';
export const POST = endpoint(async (request, id) => {
  const data = await body(request, applicationSchema, 32768);
  await rateLimit(request, 'admission', 5);
  const result = await submitApplication(data, request.headers.get('idempotency-key') ?? '', id);
  return success(result, id, result.duplicate ? 200 : 201);
});
