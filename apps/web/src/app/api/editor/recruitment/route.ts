import { endpoint, success } from '@/lib/http';
import { requirePrivateAccess } from '@/lib/auth/session';
import { recruitmentRecords } from '@/services/job-applications';
import { z } from '@/lib/validation/runtime';
export const GET = endpoint(async (request, id) => {
  const actor = await requirePrivateAccess('recruitment');
  const reference = z
    .string()
    .max(50)
    .parse(new URL(request.url).searchParams.get('reference') ?? '');
  return success(await recruitmentRecords(actor._id, reference), id);
});
