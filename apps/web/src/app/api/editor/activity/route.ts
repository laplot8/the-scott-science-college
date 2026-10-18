import { z } from '@/lib/validation/runtime';
import { endpoint, success } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { EditorialAudit } from '@/models/editorial-audit';
export const GET = endpoint(async (request, id) => {
  await requireEditor(true);
  const query = z
    .object({ page: z.coerce.number().int().min(1).max(10000).default(1) })
    .strict()
    .parse(Object.fromEntries(new URL(request.url).searchParams));
  return success(
    {
      items: await EditorialAudit.find()
        .sort({ createdAt: -1, _id: -1 })
        .skip((query.page - 1) * 30)
        .limit(30)
        .select('actorId path method outcome resourceId status createdAt')
        .lean(),
      total: await EditorialAudit.countDocuments(),
      page: query.page,
    },
    id,
  );
});
