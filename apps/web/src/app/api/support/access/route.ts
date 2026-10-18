import { body, endpoint, success } from '@/lib/http';
import { z } from '@/lib/validation/runtime';
import { rateLimit } from '@/lib/rate-limit';
import { openSupportSession } from '@/services/support-tickets';
import { env } from '@/lib/env';
export const POST = endpoint(async (request, id) => {
  const data = await body(request, z.object({ token: z.string().max(500) }).strict());
  await rateLimit(request, 'support-access', 10);
  const { session, expires } = await openSupportSession(data.token);
  const response = success({ ready: true }, id);
  response.cookies.set('scott_support', session, {
    httpOnly: true,
    sameSite: 'strict',
    secure: env().NODE_ENV === 'production',
    path: '/api/support',
    expires,
  });
  response.headers.set('Referrer-Policy', 'no-referrer');
  return response;
});
