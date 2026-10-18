import { z } from '@/lib/validation/runtime';
import { endpoint, success, body } from '@/lib/http';
import { requireEditor } from '@/lib/auth/session';
import { hashPassword, verifyPassword } from '@/lib/auth/crypto';
import { EditorialUser, EditorialSession } from '@/models';
import { AppError } from '@/lib/errors';
import { rateLimit } from '@/lib/rate-limit';
export const POST = endpoint(async (request, id) => {
  const actor = await requireEditor();
  await rateLimit(request, 'password-change', 5, String(actor._id));
  const input = await body(
    request,
    z
      .object({
        currentPassword: z.string().min(1).max(128),
        newPassword: z.string().min(14).max(128),
      })
      .strict(),
  );
  const user = await EditorialUser.findById(actor._id).select('+passwordHash');
  if (!user || !(await verifyPassword(input.currentPassword, user.passwordHash)))
    throw new AppError('VERIFICATION_FAILED', 422, 'The current password could not be verified.');
  if (input.currentPassword === input.newPassword)
    throw new AppError('VALIDATION_ERROR', 422, 'Choose a different password.');
  const updated = await EditorialUser.updateOne(
    { _id: user._id, passwordHash: user.passwordHash },
    {
      $set: { passwordHash: await hashPassword(input.newPassword) },
      $inc: { credentialVersion: 1 },
    },
  );
  if (updated.modifiedCount !== 1)
    throw new AppError('CONFLICT', 409, 'Credentials changed. Sign in again before updating.');
  await EditorialSession.updateMany({ userId: user._id }, { $set: { expiresAt: new Date() } });
  const response = success({ passwordUpdated: true, signInRequired: true }, id);
  response.cookies.set('scott_editor', '', {
    httpOnly: true,
    sameSite: 'strict',
    path: '/',
    expires: new Date(0),
  });
  return response;
});
