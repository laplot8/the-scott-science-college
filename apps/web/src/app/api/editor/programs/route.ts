import { body, endpoint, success } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { programDraftSchema } from '@/lib/content/programs';
import { paginationSchema } from '@/lib/validation';
import { createProgram, editorProgramDto } from '@/services/program-editor';
import { Program } from '@/models';
export const GET = endpoint(async (request, id) => {
  await requireEditor();
  const query = paginationSchema.parse(Object.fromEntries(new URL(request.url).searchParams));
  const [records, total] = await Promise.all([
    Program.find()
      .sort({ updatedAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit),
    Program.countDocuments(),
  ]);
  return success({ items: records.map(editorProgramDto), total, ...query }, id);
});
export const POST = endpoint(async (request, id) => {
  await requireEditor();
  const data = await body(request, programDraftSchema, 65536);
  await rateLimit(request, 'editor-programs', 60);
  return success(await createProgram(data), id, 201);
});
