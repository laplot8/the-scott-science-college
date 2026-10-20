import 'server-only';
import { config } from '../config';
export function cookieName() {
  return `__Host-scott-erp-${config().ERP_DATABASE_NAME.replaceAll('_', '-')}`;
}
export const cookieOptions = {
  secure: true,
  httpOnly: true,
  sameSite: 'strict' as const,
  path: '/',
  maxAge: 8 * 60 * 60,
};
