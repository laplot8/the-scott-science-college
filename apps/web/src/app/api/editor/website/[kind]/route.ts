import { body, endpoint, success } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { websiteKindSchema, websiteQuerySchema } from '@/lib/content/website-records';
import { WebsiteRecord } from '@/models/website-record';
import { createWebsiteRecord, websiteDto } from '@/services/website-records';
import { z } from '@/lib/validation/runtime';
type Context = { params: Promise<{ kind: string }> };
export async function GET(request: Request, context: Context) {
  return endpoint(async (request, id) => {
    await requireEditor();
    const kind = websiteKindSchema.parse((await context.params).kind),
      query = websiteQuerySchema.parse(Object.fromEntries(new URL(request.url).searchParams));
    const rows = (
      await WebsiteRecord.find({ kind, ...(query.state ? { state: query.state } : {}) }).sort({
        updatedAt: -1,
        _id: -1,
      })
    )
      .map(websiteDto)
      .filter((row) => JSON.stringify(row.content).toLowerCase().includes(query.q.toLowerCase()));
    return success(
      {
        items: rows.slice((query.page - 1) * query.limit, query.page * query.limit),
        total: rows.length,
        page: query.page,
        limit: query.limit,
      },
      id,
    );
  })(request);
}
export async function POST(request: Request, context: Context) {
  return endpoint(async (request, id) => {
    const actor = await requireEditor(),
      kind = websiteKindSchema.parse((await context.params).kind);
    const data = await body(request, z.object({ content: z.unknown() }).strict(), 65536);
    await rateLimit(request, 'website-write', 40, String(actor._id));
    return success(await createWebsiteRecord(kind, data.content, actor), id, 201);
  })(request);
}
