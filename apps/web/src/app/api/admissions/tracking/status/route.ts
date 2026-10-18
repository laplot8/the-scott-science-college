import { cookies } from 'next/headers';
import { z } from '@/lib/validation/runtime';
import { body, endpoint, success } from '@/lib/http';
import { rateLimit } from '@/lib/rate-limit';
import {
  endTracking,
  trackingCookie,
  trackingCookieOptions,
  trackingStatus,
} from '@/services/admission-tracking';
export const GET = endpoint(async (request, id) => {
  await rateLimit(request, 'tracking-status', 60);
  return success(await trackingStatus((await cookies()).get(trackingCookie)?.value), id);
});
export const POST = endpoint(async (request, id) => {
  await body(request, z.object({}).strict());
  await endTracking((await cookies()).get(trackingCookie)?.value);
  const response = success({ signedOut: true }, id);
  response.cookies.set(trackingCookie, '', { ...trackingCookieOptions, maxAge: 0 });
  return response;
});
