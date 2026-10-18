import { body, endpoint, success } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { admissionsMutationSchema } from '@/lib/content/admissions';
import { editorAdmissionsDto, updateAdmissions } from '@/services/admissions-editor';
import { revalidateAcademicPages } from '@/lib/content/revalidate-academics';
export const GET = endpoint(async (_request, id) => {
  await requireEditor();
  return success(await editorAdmissionsDto(), id);
});
export const PATCH = endpoint(async (request, id) => {
  const actor = await requireEditor();
  const data = await body(request, admissionsMutationSchema, 65536);
  await rateLimit(request, 'editor-admissions', 30);
  const saved = await updateAdmissions(data, actor);
  revalidateAcademicPages();
  return success(saved, id);
});
