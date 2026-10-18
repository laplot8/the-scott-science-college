import { body, endpoint, success } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { websiteKindSchema, websiteMutationSchema } from '@/lib/content/website-records';
import { mutateWebsiteRecord, websiteDto } from '@/services/website-records';
import { WebsiteRecord } from '@/models/website-record';
import { Types } from 'mongoose';
import { AppError } from '@/lib/errors';
import { revalidatePath } from 'next/cache';
type Context = { params: Promise<{ kind: string; id: string }> };
export async function GET(request: Request, context: Context) {
  return endpoint(async (_request, rid) => {
    await requireEditor();
    const params = await context.params,
      kind = websiteKindSchema.parse(params.kind);
    if (!Types.ObjectId.isValid(params.id))
      throw new AppError('NOT_FOUND', 404, 'Content not found.');
    const row = await WebsiteRecord.findOne({ _id: params.id, kind }).select('+history');
    if (!row) throw new AppError('NOT_FOUND', 404, 'Content not found.');
    return success(
      {
        ...websiteDto(row),
        history: row.history.map((h) => ({
          version: h.version,
          action: h.action,
          at: h.at,
          actorId: String(h.actorId),
        })),
      },
      rid,
    );
  })(request);
}
export async function PATCH(request: Request, context: Context) {
  return endpoint(async (request, rid) => {
    const actor = await requireEditor(),
      params = await context.params,
      kind = websiteKindSchema.parse(params.kind),
      data = await body(request, websiteMutationSchema, 65536);
    await rateLimit(request, 'website-write', 40, String(actor._id));
    const saved = await mutateWebsiteRecord(kind, params.id, data, actor);
    revalidatePath('/faq');
    revalidatePath('/privacy');
    revalidatePath('/terms');
    revalidatePath('/');
    return success(saved, rid);
  })(request);
}
