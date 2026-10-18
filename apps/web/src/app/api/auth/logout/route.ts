import { cookies } from 'next/headers';
import { endpoint, requireOrigin, success } from '@/lib/http';
import { digest } from '@/lib/auth/crypto';
import { EditorialSession } from '@/models';
import { connectDb } from '@/lib/db/connection';
export const POST = endpoint(async (request, id) => {
  requireOrigin(request);
  await connectDb();
  const token = (await cookies()).get('scott_editor')?.value;
  if (token) await EditorialSession.deleteOne({ tokenHash: digest(token) });
  const response = success({ signedOut: true }, id);
  response.cookies.set('scott_editor', '', {
    httpOnly: true,
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });
  return response;
});
