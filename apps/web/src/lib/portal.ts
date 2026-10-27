// These are the ERP baseline's two supported local HTTPS origins.
// No public/production origin is implied by this presentation integration.
export const erpPortalOrigins = ['https://127.0.0.2:3443', 'https://127.0.0.2:3444'] as const;
export function portalSignInUrl(origin: string | undefined): string | null {
  if (origin === undefined) return null;
  if (!erpPortalOrigins.some((allowed) => allowed === origin))
    throw new Error('ERP_PORTAL_ORIGIN_INVALID');
  return `${origin}/sign-in`;
}
