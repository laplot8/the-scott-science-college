import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cookieName } from './cookies';
import { contextFromToken, sessionView } from './auth';
import { AppError } from '../http';
import type { Action } from './types';
export async function moduleSession(actions: Action[]) {
  const me = await pageSession();
  if (!actions.some((action) => me.actions.includes(action))) redirect('/forbidden');
  return me;
}
export async function pageSession(full = true) {
  let result;
  try {
    const token = (await cookies()).get(cookieName())?.value;
    result = await sessionView(contextFromToken(token));
  } catch (error) {
    if (error instanceof AppError && error.status === 401) redirect('/sign-in');
    throw error;
  }
  if (full && result.needsMfa) redirect('/account');
  return result;
}
