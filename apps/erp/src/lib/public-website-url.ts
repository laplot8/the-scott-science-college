const LOCAL_WEBSITE_PREVIEW_URL = 'http://127.0.0.1:4720/';
const LOOPBACK_HOSTS = new Set(['127.0.0.1', '127.0.0.2', 'localhost', '::1', '[::1]']);

export type PublicWebsiteEnv = Partial<
  Record<
    | 'NODE_ENV'
    | 'ERP_MODE'
    | 'ERP_APP_ORIGIN'
    | 'ERP_PUBLIC_WEBSITE_URL'
    | 'PUBLIC_WEBSITE_URL'
    | 'WEBSITE_URL',
    string | undefined
  >
>;

function readProcessEnv(): PublicWebsiteEnv {
  if (typeof process === 'undefined' || !process.env) return {};
  return {
    NODE_ENV: process.env.NODE_ENV,
    ERP_MODE: process.env.ERP_MODE,
    ERP_APP_ORIGIN: process.env.ERP_APP_ORIGIN,
    ERP_PUBLIC_WEBSITE_URL: process.env.ERP_PUBLIC_WEBSITE_URL,
    PUBLIC_WEBSITE_URL: process.env.PUBLIC_WEBSITE_URL,
    WEBSITE_URL: process.env.WEBSITE_URL,
  };
}

export function isLocalWebsiteRuntime(env: PublicWebsiteEnv): boolean {
  const mode = env.ERP_MODE?.trim();
  if (mode === 'DEMO' || mode === 'LOCAL_TEST') return true;
  if (mode) return false;
  return env.NODE_ENV === 'development' || env.NODE_ENV === 'test';
}

export function normalizeTrustedWebsiteUrl(
  raw: string,
  options: { allowLocalHttp: boolean },
): string | null {
  const trimmed = raw.trim();
  if (!trimmed || /[\u0000-\u001f\u007f\\]/.test(trimmed)) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.username || parsed.password || parsed.search || parsed.hash) return null;
  if (parsed.pathname !== '' && parsed.pathname !== '/') return null;

  const host = parsed.hostname.toLowerCase();
  if (!host || host === '0.0.0.0' || host === '::' || host === '[::]') return null;
  const isLoopback = LOOPBACK_HOSTS.has(host);

  if (options.allowLocalHttp) {
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLoopback)) {
      return null;
    }
  } else {
    if (parsed.protocol !== 'https:' || isLoopback) {
      return null;
    }
  }

  return `${parsed.origin}/`;
}

export function resolvePublicWebsiteUrl(env: PublicWebsiteEnv = readProcessEnv()): string | null {
  const local = isLocalWebsiteRuntime(env);
  const configured =
    env.ERP_PUBLIC_WEBSITE_URL?.trim() || env.PUBLIC_WEBSITE_URL?.trim() || env.WEBSITE_URL?.trim();

  if (configured) {
    return normalizeTrustedWebsiteUrl(configured, { allowLocalHttp: local });
  }

  return local ? LOCAL_WEBSITE_PREVIEW_URL : null;
}
