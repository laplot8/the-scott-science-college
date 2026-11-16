import { z } from '@/lib/validation/runtime';
import { body, endpoint, success } from '@/lib/http';
import { currentEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { verifyTotp, digest } from '@/lib/auth/crypto';
import { EditorialUser, EditorialSession } from '@/models';
import { AppError } from '@/lib/errors';

const challengeSchema = z
  .object({
    code: z
      .string()
      .trim()
      .regex(/^\d{6}$/)
      .optional(),
    recoveryCode: z.string().trim().min(8).max(32).optional(),
  })
  .refine((data) => data.code || data.recoveryCode, {
    message: 'Provide either a TOTP code or a recovery code.',
  });

export const POST = endpoint(async (request, id) => {
  const actor = await currentEditor();
  if (!actor) throw new AppError('UNAUTHORIZED', 401, 'Sign in to complete authentication.');
  await rateLimit(request, 'mfa-challenge', 5, actor.email);

  const input = await body(request, challengeSchema);
  const user = await EditorialUser.findById(actor._id).select('+mfaSecret +recoveryCodes');
  if (!user || !user.mfaSecret) {
    throw new AppError(
      'VALIDATION_ERROR',
      400,
      'Multi-factor authentication is not configured for this account.',
    );
  }

  const now = new Date();
  if (input.code) {
    const step = verifyTotp(user.mfaSecret, input.code);
    if (step === null || step <= (user.lastMfaStep ?? 0)) {
      throw new AppError('UNAUTHORIZED', 401, 'Invalid or expired authenticator code.');
    }
    await EditorialUser.updateOne(
      { _id: user._id },
      { $set: { lastMfaStep: step, lastStepUpAt: now } },
    );
  } else if (input.recoveryCode) {
    const hash = digest(input.recoveryCode.toUpperCase());
    const stored = user.recoveryCodes ?? [];
    if (!stored.includes(hash)) {
      throw new AppError('UNAUTHORIZED', 401, 'Invalid recovery code.');
    }
    await EditorialUser.updateOne(
      { _id: user._id },
      {
        $pull: { recoveryCodes: hash },
        $set: { lastStepUpAt: now },
      },
    );
  }

  if (actor.sessionId) {
    await EditorialSession.updateOne(
      { _id: actor.sessionId },
      {
        $set: {
          needsMfa: false,
          mfaVerifiedAt: now,
        },
      },
    );
  }

  return success({ verified: true, needsMfa: false }, id);
});
