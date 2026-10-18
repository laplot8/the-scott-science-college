import 'server-only';
import { cookies } from 'next/headers';
import { connectDb } from '../db/connection';
import { EditorialSession, EditorialUser } from '@/models';
import { digest } from './crypto';
import { AppError } from '../errors';
import { legacyRole, websiteRole } from './roles';
export async function currentEditor() {
  const token = (await cookies()).get('scott_editor')?.value;
  if (!token || !/^[a-f0-9]{96}$/.test(token)) return null;
  await connectDb();
  const session = await EditorialSession.findOne({
    tokenHash: digest(token),
    expiresAt: { $gt: new Date() },
  }).lean();
  if (!session) return null;
  const user = await EditorialUser.findOne({ _id: session.userId, enabled: true })
    .select(
      'email displayName role recruitmentAccess supportAccess inquiryAccess credentialVersion',
    )
    .lean();
  return user && (user.credentialVersion ?? 0) === (session.credentialVersion ?? 0)
    ? { ...user, role: legacyRole(user.role), websiteRole: websiteRole(user.role) }
    : null;
}
export async function requireEditor(admin = false) {
  const user = await currentEditor();
  if (!user) throw new AppError('UNAUTHORIZED', 401, 'Sign in to the website editorial studio.');
  if (admin && user.role !== 'Admin')
    throw new AppError('FORBIDDEN', 403, 'Administrator approval is required.');
  return user;
}
export async function requirePrivateAccess(purpose: 'recruitment' | 'support' | 'inquiry') {
  const user = await requireEditor();
  if (!user[`${purpose}Access`])
    throw new AppError('FORBIDDEN', 403, 'Explicit confidential submission access is required.');
  return user;
}
