import { randomBytes } from 'node:crypto';
import { body, endpoint, success } from '@/lib/http';
import { loginSchema } from '@/lib/validation';
import { rateLimit } from '@/lib/rate-limit';
import { verifyPassword, hashPassword, digest, verifyTotp } from '@/lib/auth/crypto';
import { EditorialUser, EditorialSession } from '@/models';
import { AppError } from '@/lib/errors';
import { env } from '@/lib/env';
import { isPrivilegedRole } from '@/lib/auth/roles';

let dummyHash: Promise<string> | undefined;

export const POST = endpoint(async (request, id) => {
  const data = await body(request, loginSchema);
  await rateLimit(request, 'login-global', 30);
  await rateLimit(request, 'login-account', 5, data.email);

  const user = await EditorialUser.findOne({ email: data.email, enabled: true }).select(
    '+passwordHash +mfaSecret +recoveryCodes',
  );
  dummyHash ??= hashPassword(randomBytes(32).toString('hex'));
  const valid = await verifyPassword(data.password, user?.passwordHash ?? (await dummyHash));
  if (!valid || !user) throw new AppError('UNAUTHORIZED', 401, 'Email or password is incorrect.');

  const privileged = isPrivilegedRole(user.role);
  let needsMfa = false;
  let mfaVerifiedAt: Date | undefined;
  let recoveryCodeUsed = false;

  if (user.mfaEnabled && user.mfaSecret) {
    if (data.totpCode) {
      await rateLimit(request, 'mfa-totp', 5, data.email);
      const step = verifyTotp(user.mfaSecret, data.totpCode);
      if (step === null || step <= (user.lastMfaStep ?? 0)) {
        throw new AppError('UNAUTHORIZED', 401, 'Invalid or expired authenticator code.');
      }
      const now = new Date();
      await EditorialUser.updateOne(
        { _id: user._id },
        { $set: { lastMfaStep: step, lastStepUpAt: now } },
      );
      needsMfa = false;
      mfaVerifiedAt = now;
    } else if (data.recoveryCode) {
      await rateLimit(request, 'mfa-recovery', 5, data.email);
      const codeHash = digest(data.recoveryCode.toUpperCase());
      const stored = user.recoveryCodes ?? [];
      if (!stored.includes(codeHash)) {
        throw new AppError('UNAUTHORIZED', 401, 'Invalid recovery code.');
      }
      const now = new Date();
      await EditorialUser.updateOne(
        { _id: user._id },
        {
          $pull: { recoveryCodes: codeHash },
          $set: { lastStepUpAt: now },
        },
      );
      needsMfa = false;
      mfaVerifiedAt = now;
      recoveryCodeUsed = true;
    } else {
      needsMfa = true;
    }
  } else if (privileged) {
    needsMfa = false;
  }

  const token = randomBytes(48).toString('hex');
  const expires = new Date(Date.now() + 8 * 60 * 60 * 1000);
  await EditorialSession.create({
    userId: user._id,
    tokenHash: digest(token),
    credentialVersion: user.credentialVersion ?? 0,
    needsMfa,
    mfaVerifiedAt,
    expiresAt: expires,
  });

  const response = success(
    {
      role: user.role,
      displayName: user.displayName,
      requiresMfa: needsMfa,
      setupMfaRequired: privileged && !user.mfaEnabled,
      mfaVerified: !needsMfa && Boolean(mfaVerifiedAt),
      recoveryCodeUsed,
    },
    id,
  );

  response.cookies.set('scott_editor', token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: env().NODE_ENV === 'production',
    path: '/',
    expires,
  });

  return response;
});
