import 'server-only';
import { Types } from 'mongoose';
import { z } from '@/lib/validation/runtime';
import { SiteSetting } from '@/models';
import { settingSchemas, settingMutationSchema, type SettingKey } from '@/lib/content/studio';
import { AppError } from '@/lib/errors';
export function settingDto(row: InstanceType<typeof SiteSetting>) {
  return {
    key: row.key as SettingKey,
    version: row.__v ?? 0,
    state: row.get('editorialState') ?? (row.needsVerification ? 'draft' : 'published'),
    needsVerification: row.needsVerification,
    value: row.value,
    sourceReference: row.get('sourceReference') ?? '',
    expiresAt: row.get('expiresAt')?.toISOString() ?? null,
    updatedAt: row.updatedAt?.toISOString(),
    history: (row.get('history') ?? []).map((h) => ({
      version: h.version,
      action: h.action,
      at: h.at,
      actorId: String(h.actorId),
    })),
  };
}
export async function mutateSetting(
  raw: z.infer<typeof settingMutationSchema>,
  actor: { _id: Types.ObjectId; role: string },
) {
  const input = settingMutationSchema.parse(raw),
    row = await SiteSetting.findOne({ key: input.key }).select('+history');
  if ((row?.__v ?? (row ? 0 : -1)) !== input.version)
    throw new AppError('CONFLICT', 409, 'Settings changed. Reload before saving.');
  if ((row?.get('history')?.length ?? 0) >= 200)
    throw new AppError(
      'CONFLICT',
      409,
      'Preserve the full settings history before further changes.',
    );
  const prior =
    input.action === 'restore'
      ? (
          row?.get('history') as
            { version: number; value: unknown; sourceReference: string }[] | undefined
        )?.find((h) => h.version === input.revision)
      : null;
  if (input.action === 'restore' && !prior)
    throw new AppError('NOT_FOUND', 404, 'Revision not found.');
  const value = settingSchemas[input.key].parse(
      input.action === 'archive' ? row?.value : (prior?.value ?? input.value),
    ),
    source = prior?.sourceReference ?? input.sourceReference;
  if (input.action === 'publish') {
    if (actor.role !== 'Admin')
      throw new AppError('FORBIDDEN', 403, 'Website administrator approval is required.');
    if (
      !input.confirmAccuracy ||
      !source ||
      (input.expiresAt && Date.parse(input.expiresAt) <= Date.now())
    )
      throw new AppError(
        'VERIFICATION_REQUIRED',
        422,
        'Current institutional verification and an approval reference are required.',
      );
  }
  const state =
      input.action === 'publish'
        ? 'published'
        : input.action === 'archive'
          ? 'archived'
          : input.action === 'send-review'
            ? 'review'
            : 'draft',
    version = input.version + 1,
    fields = {
      value,
      needsVerification: state !== 'published',
      editorialState: state,
      approvedAt: state === 'published' ? new Date() : null,
      approvedBy: state === 'published' ? actor._id : null,
      sourceReference: source,
      expiresAt: input.expiresAt,
      updatedBy: actor._id,
    },
    history = {
      version,
      at: new Date(),
      actorId: actor._id,
      action: input.action,
      value,
      sourceReference: source,
    };
  if (!row) {
    try {
      return settingDto(
        await SiteSetting.create({ key: input.key, ...fields, history: [history] }),
      );
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 11000)
        throw new AppError('CONFLICT', 409, 'Settings were created by another editor. Reload.');
      throw error;
    }
  }
  const saved = await SiteSetting.findOneAndUpdate(
    {
      _id: row._id,
      ...(input.version === 0
        ? { $or: [{ __v: 0 }, { __v: { $exists: false } }] }
        : { __v: input.version }),
    },
    { $set: fields, $inc: { __v: 1 }, $push: { history } },
    { returnDocument: 'after', runValidators: true },
  );
  if (!saved) throw new AppError('CONFLICT', 409, 'Settings changed. Reload.');
  return settingDto(saved);
}
