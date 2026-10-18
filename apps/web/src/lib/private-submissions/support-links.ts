import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { z } from '@/lib/validation/runtime';
import { digest } from '@/lib/auth/crypto';
import { env } from '@/lib/env';
import { AppError } from '@/lib/errors';
const claimsSchema = z
  .object({
    reference: z.string().regex(/^TKT-[a-f0-9-]{36}$/),
    expires: z.number().int().positive(),
  })
  .strict();
export function signSupportLink(reference: string, expires = Date.now() + 14 * 86400000) {
  const payload = Buffer.from(JSON.stringify(claimsSchema.parse({ reference, expires }))).toString(
    'base64url',
  );
  return `${payload}.${digest(`support-link:v1:${payload}`)}`;
}
export function verifySupportLink(token: string) {
  try {
    if (token.length > 500 || !/^[A-Za-z0-9_-]+\.[a-f0-9]{64}$/.test(token)) throw new Error();
    const [payload, signature] = token.split('.');
    const expected = digest(`support-link:v1:${payload}`);
    if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) throw new Error();
    const claims = claimsSchema.parse(
      JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')),
    );
    if (claims.expires <= Date.now() || claims.expires > Date.now() + 14 * 86400000 + 60000)
      throw new Error();
    return claims;
  } catch {
    throw new AppError(
      'VERIFICATION_FAILED',
      422,
      'This follow-up link is invalid or expired. Use a current link from your ticket email.',
    );
  }
}
export function supportUrl(reference: string) {
  const url = new URL('/report-a-problem/follow-up', env().APP_URL);
  url.hash = `token=${signSupportLink(reference)}`;
  return url.toString();
}
