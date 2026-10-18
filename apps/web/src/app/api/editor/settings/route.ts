import { endpoint, success, body } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { settingKeySchema, settingMutationSchema } from '@/lib/content/studio';
import { SiteSetting } from '@/models';
import { mutateSetting, settingDto } from '@/services/studio-settings';
import { revalidatePath } from 'next/cache';
export const GET = endpoint(async (request, id) => {
  await requireEditor();
  const key = settingKeySchema.parse(new URL(request.url).searchParams.get('key'));
  const row = await SiteSetting.findOne({ key }).select('+history');
  return success(
    row
      ? settingDto(row)
      : {
          key,
          version: -1,
          state: 'draft',
          value: null,
          history: [],
          sourceReference: '',
          expiresAt: null,
        },
    id,
  );
});
export const PATCH = endpoint(async (request, id) => {
  const actor = await requireEditor(),
    input = await body(request, settingMutationSchema, 65536),
    saved = await mutateSetting(input, actor);
  revalidatePath('/', 'layout');
  return success(saved, id);
});
