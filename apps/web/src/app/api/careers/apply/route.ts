import { endpoint, success } from '@/lib/http';
import { multipart } from '@/lib/private-submissions/uploads';
import { rateLimit } from '@/lib/rate-limit';
import { applyForJob } from '@/services/job-applications';
export const POST = endpoint(async (request, id) => {
  await rateLimit(request, 'job-apply', 8);
  const { fields, file } = await multipart(request);
  const result = await applyForJob(fields, file, request.headers.get('idempotency-key') ?? '');
  return success(result, id, result.duplicate ? 200 : 201);
});
