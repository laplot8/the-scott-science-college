import { z } from '@/lib/validation/runtime';
import { body, endpoint, success } from '@/lib/http';
import { currentEditor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { verifyTotp } from '@/lib/auth/crypto';
import { EditorialUser, EditorialSession } from '@/models';
import { AppError } from '@/lib/errors';

const verifySchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit code from your authenticator app.'),
});

export const POST = endpoint(async (request, id) => {
  const actor = await currentEditor();
  if (!actor) throw new AppError('UNAUTHORIZED', 401, 'Sign in to configure authenticator.');
  await rateLimit(request, 'mfa-verify', 5, actor.email);

  const input = await body(request, verifySchema);
  const user = await EditorialUser.findById(actor._id).select('+mfaSecret');
  if (!user || !user.mfaSecret) {
    throw new AppError('VALIDATION_ERROR', 400, 'Start authenticator setup before verifying.');
  }

  const step = verifyTotp(user.mfaSecret, input.code);
  if (step === null || step <= (user.lastMfaStep ?? 0)) {
    throw new AppError(
      'VALIDATION_ERROR',
      422,
      'Invalid or expired authenticator code. Check time sync.',
    );
  }

  const now = new Date();
  await EditorialUser.updateOne(
    { _id: user._id },
    {
      $set: {
        mfaEnabled: true,
        lastMfaStep: step,
        lastStepUpAt: now,
      },
    },
  );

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

  return success({ mfaEnabled: true, verified: true }, id);
});
