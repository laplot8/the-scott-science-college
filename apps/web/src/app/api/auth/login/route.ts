import { randomBytes } from 'node:crypto';
import { body, endpoint, success } from '@/lib/http';
import { loginSchema } from '@/lib/validation';
import { rateLimit } from '@/lib/rate-limit';
import { verifyPassword, hashPassword, digest } from '@/lib/auth/crypto';
import { EditorialUser, EditorialSession } from '@/models';
import { AppError } from '@/lib/errors';
import { env } from '@/lib/env';
let dummyHash: Promise<string> | undefined;
export const POST = endpoint(async (request, id) => {
  const data = await body(request, loginSchema);
  await rateLimit(request, 'login-global', 30);
  await rateLimit(request, 'login-account', 5, data.email);
  const user = await EditorialUser.findOne({ email: data.email, enabled: true }).select(
    '+passwordHash',
  );
  dummyHash ??= hashPassword(randomBytes(32).toString('hex'));
  const valid = await verifyPassword(data.password, user?.passwordHash ?? (await dummyHash));
  if (!valid || !user) throw new AppError('UNAUTHORIZED', 401, 'Email or password is incorrect.');
  const token = randomBytes(48).toString('hex');
  const expires = new Date(Date.now() + 8 * 60 * 60 * 1000);
  await EditorialSession.create({
    userId: user._id,
    tokenHash: digest(token),
    expiresAt: expires,
    credentialVersion: user.credentialVersion ?? 0,
  });
  const response = success({ role: user.role, displayName: user.displayName }, id);
  response.cookies.set('scott_editor', token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: env().NODE_ENV === 'production',
    path: '/',
    expires,
  });
  return response;
});
