import { z } from '@/lib/validation/runtime';
import { body, endpoint, success } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { referenceSchema, reviewMutationSchema } from '@/lib/admissions/contracts';
import { admissionReview, updateAdmissionReview } from '@/services/admission-review';
export const POST = endpoint(async (request, id) => {
  await requireEditor(true);
  const data = await body(request, z.object({ reference: referenceSchema }).strict());
  await rateLimit(request, 'admissions-review-read', 30);
  return success(await admissionReview(data.reference), id);
});
export const PATCH = endpoint(async (request, id) => {
  const actor = await requireEditor(true);
  const data = await body(request, reviewMutationSchema);
  await rateLimit(request, 'admissions-review-write', 30);
  return success(await updateAdmissionReview(data, actor), id);
});
