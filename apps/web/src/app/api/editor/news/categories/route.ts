import { body, endpoint, success } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { categoryMutationSchema } from '@/lib/content/news';
import { NewsCategory } from '@/models';
import { AppError } from '@/lib/errors';
export const GET = endpoint(async (_request, id) => {
  await requireEditor();
  const docs = await NewsCategory.find().select('title slug state').sort({ title: 1 }).limit(50);
  return success(
    docs.map((v) => ({ id: v._id.toString(), title: v.title, slug: v.slug, state: v.state })),
    id,
  );
});
export const POST = endpoint(async (request, id) => {
  const actor = await requireEditor(true);
  const data = await body(request, categoryMutationSchema);
  await rateLimit(request, 'editor-categories', 20, actor._id.toString());
  const doc = new NewsCategory({
    title: data.title,
    slug: data.slug,
    state: 'published',
    needsVerification: false,
    developmentOnly: false,
    approvedAt: new Date(),
    approvedBy: actor._id,
    publishedAt: new Date(),
  });
  doc.set('sourceReference', data.sourceReference);
  try {
    await doc.save();
  } catch (error) {
    if (typeof error === 'object' && error && 'code' in error && error.code === 11000)
      throw new AppError('CONFLICT', 409, 'This category slug already exists.');
    throw error;
  }
  return success(
    { id: doc._id.toString(), title: doc.title, slug: doc.slug, state: doc.state },
    id,
    201,
  );
});
