import { z } from '@/lib/validation/runtime';
import { body, endpoint, success } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { editorialModels } from '@/repositories/editorial';
import { paginationSchema } from '@/lib/validation';
import { AppError } from '@/lib/errors';
import { env } from '@/lib/env';
const kindSchema = z.enum([
  'news',
  'categories',
  'notices',
  'albums',
  'programs',
  'faculty',
  'vacancies',
]);
const createSchema = z
  .object({
    kind: kindSchema,
    title: z.string().trim().min(1).max(160),
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(160),
  })
  .strict();
export const GET = endpoint(async (request, id) => {
  await requireEditor();
  const params = new URL(request.url).searchParams;
  const kind = kindSchema.parse(params.get('kind') ?? 'news');
  const { page, limit } = paginationSchema.parse({
    page: params.get('page') ?? 1,
    limit: params.get('limit') ?? 20,
  });
  const model = editorialModels[kind];
  const [items, total] = await Promise.all([
    model
      .find()
      .select('title slug state needsVerification developmentOnly')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    model.countDocuments(),
  ]);
  return success({ items, page, limit, total }, id);
});
export const POST = endpoint(async (request, id) => {
  await requireEditor();
  const data = await body(request, createSchema);
  await rateLimit(request, 'editor-content', 30);
  try {
    const item = await editorialModels[data.kind].create({
      title: data.title,
      slug: data.slug,
      developmentOnly: env().NODE_ENV !== 'production',
    });
    return success({ id: item._id, state: 'draft', needsVerification: true }, id, 201);
  } catch (error) {
    if (typeof error === 'object' && error && 'code' in error && error.code === 11000)
      throw new AppError('CONFLICT', 409, 'This content slug already exists.');
    throw error;
  }
});
