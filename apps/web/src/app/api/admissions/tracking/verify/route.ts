import { cookies } from 'next/headers';
import { body, endpoint, success } from '@/lib/http';
import { env } from '@/lib/env';
import { rateLimit } from '@/lib/rate-limit';
import { trackingVerifySchema } from '@/lib/admissions/contracts';
import {
  verifyTracking,
  browserCookie,
  trackingCookie,
  trackingCookieOptions,
} from '@/services/admission-tracking';
export const POST = endpoint(async (request, id) => {
  const data = await body(request, trackingVerifySchema);
  await rateLimit(request, 'tracking-verify', 15);
  const token = await verifyTracking(data, (await cookies()).get(browserCookie)?.value ?? '');
  const response = success({ verified: true }, id);
  response.cookies.set(trackingCookie, token, {
    ...trackingCookieOptions,
    secure: new URL(env().APP_URL).protocol === 'https:',
    maxAge: 900,
  });
  return response;
});
