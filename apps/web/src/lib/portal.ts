import { isIP } from 'node:net';

const localErpOrigins = new Set(['https://127.0.0.2:3443', 'https://127.0.0.2:3444']);
const localWebsiteHosts = new Set(['localhost', '127.0.0.1', '[::1]']);

/** The destination is operator-configured and never comes from a visitor request. */
export function portalSignInUrl(origin: string | undefined, websiteUrl: string): string | null {
  if (origin === undefined || origin === '') return null;
  const url = URL.parse(origin);
  const website = new URL(websiteUrl);
  const hostname = url?.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '') ?? '';
  const publicHost = hostname.includes('.') && !hostname.endsWith('.localhost') && !isIP(hostname);
  const allowedLoopback = localWebsiteHosts.has(website.hostname) && localErpOrigins.has(origin);
  if (
    url?.protocol !== 'https:' ||
    url.origin !== origin ||
    url.origin === website.origin ||
    !(publicHost || allowedLoopback)
  ) {
    throw new Error('ERP_PORTAL_ORIGIN must be a separate approved HTTPS origin without a path.');
  }
  return new URL('/sign-in', url).href;
}
