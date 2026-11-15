import { randomBytes } from 'node:crypto';
import { endpoint, success } from '@/lib/http';
import { currentEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { newMfaSecret, digest } from '@/lib/auth/crypto';
import { EditorialUser } from '@/models';
import { AppError } from '@/lib/errors';

export const POST = endpoint(async (request, id) => {
  const actor = await currentEditor();
  if (!actor) throw new AppError('UNAUTHORIZED', 401, 'Sign in to configure authenticator.');
  await rateLimit(request, 'mfa-setup', 5, actor.email);

  const secret = newMfaSecret();
  const rawCodes = Array.from({ length: 8 }, () => randomBytes(5).toString('hex').toUpperCase());
  const hashedCodes = rawCodes.map((code) => digest(code));

  await EditorialUser.updateOne(
    { _id: actor._id },
    {
      $set: {
        mfaSecret: secret,
        recoveryCodes: hashedCodes,
      },
    },
  );

  const otpauthUri = `otpauth://totp/The%20Scott%20Science%20College%20Studio:${encodeURIComponent(
    actor.email,
  )}?secret=${secret}&issuer=The%20Scott%20Science%20College`;

  return success(
    {
      secret,
      otpauthUri,
      recoveryCodes: rawCodes,
    },
    id,
  );
});
