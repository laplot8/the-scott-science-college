import { body, endpoint, success } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { programMutationSchema } from '@/lib/content/programs';
import { objectIdSchema, archiveSchema } from '@/lib/content/news';
import { archiveProgram, updateProgram, editorProgramDto } from '@/services/program-editor';
import { Program } from '@/models';
import { AppError } from '@/lib/errors';
import { revalidateAcademicPages } from '@/lib/content/revalidate-academics';
const identifier = (request: Request) =>
  objectIdSchema.parse(new URL(request.url).pathname.split('/').at(-1));
export const GET = endpoint(async (request, id) => {
  await requireEditor();
  const doc = await Program.findById(identifier(request));
  if (!doc) throw new AppError('NOT_FOUND', 404, 'Program not found.');
  return success(editorProgramDto(doc), id);
});
export const PATCH = endpoint(async (request, id) => {
  const actor = await requireEditor();
  const data = await body(request, programMutationSchema, 65536);
  await rateLimit(request, 'editor-programs', 60);
  const saved = await updateProgram(identifier(request), data, actor);
  revalidateAcademicPages();
  return success(saved, id);
});
export const DELETE = endpoint(async (request, id) => {
  await requireEditor();
  const data = await body(request, archiveSchema);
  await rateLimit(request, 'editor-programs', 60);
  const archived = await archiveProgram(identifier(request), data.version);
  revalidateAcademicPages();
  return success(archived, id);
});
