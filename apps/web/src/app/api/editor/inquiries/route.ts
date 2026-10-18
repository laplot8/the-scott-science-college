import { endpoint, success, body } from '@/lib/http';
import { requirePrivateAccess } from '@/lib/auth/session';
import { ContactInquiry } from '@/models';
import { PrivateAccessAudit } from '@/models/private-submissions';
import { inquiryMutationSchema } from '@/lib/content/studio';
import { AppError } from '@/lib/errors';
import { z } from '@/lib/validation/runtime';
export const GET = endpoint(async (request, id) => {
  const actor = await requirePrivateAccess('inquiry'),
    params = z
      .object({
        reference: z.string().max(50).default(''),
        status: z.enum(['', 'received', 'in-review', 'closed']).default(''),
        page: z.coerce.number().int().min(1).max(10000).default(1),
      })
      .strict()
      .parse(Object.fromEntries(new URL(request.url).searchParams));
  if (!params.reference) {
    const filter = params.status ? { status: params.status } : {};
    return success(
      {
        items: (
          await ContactInquiry.find(filter)
            .select('+subject')
            .sort({ createdAt: -1, _id: -1 })
            .skip((params.page - 1) * 20)
            .limit(20)
        ).map((row) => ({
          reference: row.reference,
          subject: row.get('subject') ?? 'Website inquiry',
          status: row.status,
          createdAt: row.createdAt,
        })),
        total: await ContactInquiry.countDocuments(filter),
        page: params.page,
      },
      id,
    );
  }
  const row = await ContactInquiry.findOne({ reference: params.reference }).select(
    '+name +email +phone +message +subject +reviewHistory',
  );
  if (!row) throw new AppError('NOT_FOUND', 404, 'Inquiry not found.');
  await PrivateAccessAudit.create({
    actorId: actor._id,
    reference: row.reference,
    action: 'inquiry-detail-read',
  });
  return success(
    {
      reference: row.reference,
      name: row.name,
      email: row.email,
      phone: row.phone ?? '',
      message: row.message,
      subject: row.get('subject') ?? '',
      status: row.status,
      version: row.get('reviewVersion') ?? 0,
      history: row.get('reviewHistory') ?? [],
    },
    id,
  );
});
export const PATCH = endpoint(async (request, id) => {
  const actor = await requirePrivateAccess('inquiry'),
    input = await body(request, inquiryMutationSchema);
  const row = await ContactInquiry.findOne({ reference: input.reference }).select('+reviewHistory');
  if (!row) throw new AppError('NOT_FOUND', 404, 'Inquiry not found.');
  if ((row.get('reviewVersion') ?? 0) !== input.version)
    throw new AppError('CONFLICT', 409, 'Inquiry changed. Reload.');
  if ((row.get('reviewHistory')?.length ?? 0) >= 200)
    throw new AppError('CONFLICT', 409, 'History is full; preserve it before further changes.');
  if (row.status === input.status && !input.note)
    throw new AppError('VALIDATION_ERROR', 422, 'Change status or add an internal note.');
  const saved = await ContactInquiry.findOneAndUpdate(
    {
      _id: row._id,
      ...(input.version === 0
        ? { $or: [{ reviewVersion: 0 }, { reviewVersion: { $exists: false } }] }
        : { reviewVersion: input.version }),
    },
    {
      $set: { status: input.status },
      $inc: { reviewVersion: 1 },
      $push: {
        reviewHistory: {
          at: new Date(),
          actorId: actor._id,
          status: input.status,
          note: input.note,
        },
      },
    },
    { returnDocument: 'after', runValidators: true },
  );
  if (!saved) throw new AppError('CONFLICT', 409, 'Inquiry changed. Reload.');
  return success(
    { reference: saved.reference, status: saved.status, version: saved.get('reviewVersion') },
    id,
  );
});
