import { body, endpoint, success } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { directoryKindSchema, directoryMutationSchema } from '@/lib/content/directory';
import { objectIdSchema, archiveSchema } from '@/lib/content/news';
import { directoryModels } from '@/repositories/directory';
import { editorDirectoryDto, updateDirectory, archiveDirectory } from '@/services/directory-editor';
import { AppError } from '@/lib/errors';
import { revalidatePath } from 'next/cache';
function identifiers(request: Request) {
  const parts = new URL(request.url).pathname.split('/');
  return {
    kind: directoryKindSchema.parse(parts.at(-2)),
    recordId: objectIdSchema.parse(parts.at(-1)),
  };
}
function refresh() {
  for (const path of ['/', '/about', '/faculty', '/careers', '/sitemap.xml']) revalidatePath(path);
  revalidatePath('/(articles)/careers/[slug]', 'page');
}
export const GET = endpoint(async (request, id) => {
  await requireEditor();
  const { kind, recordId } = identifiers(request),
    doc = await directoryModels[kind].findById(recordId);
  if (!doc) throw new AppError('NOT_FOUND', 404, 'Record not found.');
  return success(editorDirectoryDto(kind, doc), id);
});
export const PATCH = endpoint(async (request, id) => {
  const actor = await requireEditor(),
    { kind, recordId } = identifiers(request),
    data = await body(request, directoryMutationSchema, 32768);
  await rateLimit(request, 'editor-directory', 60);
  const saved = await updateDirectory(kind, recordId, data, actor);
  refresh();
  return success(saved, id);
});
export const DELETE = endpoint(async (request, id) => {
  await requireEditor();
  const { kind, recordId } = identifiers(request),
    data = await body(request, archiveSchema);
  await rateLimit(request, 'editor-directory', 60);
  const saved = await archiveDirectory(kind, recordId, data.version);
  refresh();
  return success(saved, id);
});
