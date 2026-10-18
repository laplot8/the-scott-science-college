import { randomBytes } from 'node:crypto';
import { after } from 'next/server';
import { cookies } from 'next/headers';
import { body, endpoint, success } from '@/lib/http';
import { env } from '@/lib/env';
import { rateLimit } from '@/lib/rate-limit';
import { trackingStartSchema } from '@/lib/admissions/contracts';
import {
  startTracking,
  deliverTrackingCode,
  browserCookie,
  trackingCookieOptions,
} from '@/services/admission-tracking';
export const POST = endpoint(async (request, id) => {
  const data = await body(request, trackingStartSchema);
  await rateLimit(request, 'tracking-start', 10);
  await rateLimit(request, 'tracking-identity', 3, `${data.reference}:${data.email}`);
  const jar = await cookies(),
    previous = jar.get(browserCookie)?.value;
  const browser =
    previous && /^[a-f0-9]{64}$/.test(previous) ? previous : randomBytes(32).toString('hex');
  const result = await startTracking(data, browser);
  after(() => deliverTrackingCode(result.outboxId));
  const response = success(
    {
      challenge: result.challenge,
      message:
        'If these details match an application, a code will be sent to its email. Delivery may be delayed. Check your inbox, then request another code if needed.',
    },
    id,
  );
  response.cookies.set(browserCookie, browser, {
    ...trackingCookieOptions,
    secure: new URL(env().APP_URL).protocol === 'https:',
    maxAge: 1200,
  });
  return response;
});
