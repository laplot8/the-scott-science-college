import { body, endpoint, success } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { directoryKindSchema, directorySchemas } from '@/lib/content/directory';
import { paginationSchema } from '@/lib/validation';
import { directoryModels } from '@/repositories/directory';
import { createDirectory, editorDirectoryDto } from '@/services/directory-editor';
const kind = (request: Request) =>
  directoryKindSchema.parse(new URL(request.url).pathname.split('/').at(-1));
export const GET = endpoint(async (request, id) => {
  await requireEditor();
  const k = kind(request),
    query = paginationSchema.parse(Object.fromEntries(new URL(request.url).searchParams));
  const [records, total] = await Promise.all([
    directoryModels[k]
      .find()
      .sort({ updatedAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    directoryModels[k].countDocuments(),
  ]);
  return success({ items: records.map((doc) => editorDirectoryDto(k, doc)), total, ...query }, id);
});
export const POST = endpoint(async (request, id) => {
  await requireEditor();
  const k = kind(request),
    data = await body<unknown>(request, directorySchemas[k], 32768);
  await rateLimit(request, 'editor-directory', 60);
  return success(await createDirectory(k, data), id, 201);
});
