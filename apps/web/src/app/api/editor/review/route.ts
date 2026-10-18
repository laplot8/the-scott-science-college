import { endpoint, success } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { NewsArticle } from '@/models';
export const GET = endpoint(async (_request, id) => {
  await requireEditor(true);
  const awaitingVerification = await NewsArticle.countDocuments({
    needsVerification: true,
    state: { $in: ['draft', 'review'] },
  });
  return success({ awaitingVerification }, id);
});
