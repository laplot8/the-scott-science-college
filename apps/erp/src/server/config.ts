import 'server-only';
import { z } from 'zod';
import { resolvePublicWebsiteUrl } from '@/lib/public-website-url';

const baseSchema = z.object({
  ERP_MODE: z.enum(['DEMO', 'LOCAL_TEST', 'STAGING', 'PRODUCTION']),
  ERP_APP_ORIGIN: z.string().trim().url(),
  ERP_PUBLIC_WEBSITE_URL: z.string().trim().min(1).optional(),
  ERP_DATABASE_NAME: z.string().min(1),
  ERP_MONGODB_URI: z.string().min(1),
  ERP_SESSION_SECRET: z.string().regex(/^[a-f0-9]{96}$/),
  ERP_FILE_ROOT: z.string().default('.local/private-files'),
  ERP_MAIL_HOST: z.string().min(1),
  ERP_MAIL_PORT: z.coerce.number().int().positive(),
  ERP_MAIL_USER: z.string().optional(),
  ERP_MAIL_PASSWORD: z.string().optional(),
  ERP_MAIL_SECURE: z.enum(['true', 'false']).default('false'),
  ERP_EXTERNAL_SENDS_ENABLED: z.enum(['true', 'false']).default('false'),
  ERP_AI_PROVIDER: z.literal('disabled'),
  ERP_AI_LOCAL_ADAPTER: z.enum(['disabled', 'deterministic']).default('disabled'),
  ERP_ANTIVIRUS_PROVIDER: z.enum(['synthetic', 'clamav']).default('synthetic'),
  ERP_CLAMAV_HOST: z.string().default('127.0.0.1'),
  ERP_CLAMAV_PORT: z.coerce.number().default(3310),
});

export function validateConfig(input: NodeJS.ProcessEnv) {
  const parsed = baseSchema.safeParse(input);
  if (!parsed.success) throw new Error('ERP_CONFIGURATION_INVALID');
  const c = parsed.data;

  if (c.ERP_PUBLIC_WEBSITE_URL && !resolvePublicWebsiteUrl(input)) {
    throw new Error('ERP_CONFIGURATION_INVALID');
  }

  // Path traversal guard on file root
  if (
    c.ERP_FILE_ROOT.includes('..') ||
    c.ERP_FILE_ROOT.startsWith('/etc') ||
    c.ERP_FILE_ROOT.startsWith('C:\\Windows')
  ) {
    throw new Error('ERP_CONFIGURATION_INVALID');
  }

  let u: URL;
  try {
    u = new URL(c.ERP_MONGODB_URI);
  } catch {
    throw new Error('ERP_DATABASE_BOUNDARY_INVALID');
  }

  if (u.username === 'erp_migrator') {
    throw new Error('ERP_DATABASE_BOUNDARY_INVALID');
  }

  if (c.ERP_MODE === 'DEMO' || c.ERP_MODE === 'LOCAL_TEST') {
    if (
      c.ERP_APP_ORIGIN !== 'https://127.0.0.2:3443' &&
      c.ERP_APP_ORIGIN !== 'https://127.0.0.2:3444'
    ) {
      throw new Error('ERP_CONFIGURATION_INVALID');
    }
    if (!/^scott_erp_(demo|test_[a-z0-9_]+)$/.test(c.ERP_DATABASE_NAME)) {
      throw new Error('ERP_CONFIGURATION_INVALID');
    }
    if (c.ERP_EXTERNAL_SENDS_ENABLED !== 'false') {
      throw new Error('ERP_CONFIGURATION_INVALID');
    }
    if (c.ERP_MAIL_HOST !== '127.0.0.2' || c.ERP_MAIL_PORT !== 1035) {
      throw new Error('ERP_CONFIGURATION_INVALID');
    }
    if (c.ERP_FILE_ROOT !== '.local/private-files') {
      throw new Error('ERP_CONFIGURATION_INVALID');
    }
    if (
      u.protocol !== 'mongodb:' ||
      u.hostname !== '127.0.0.1' ||
      u.port !== '27028' ||
      u.pathname !== `/${c.ERP_DATABASE_NAME}` ||
      u.username !== 'erp_runtime' ||
      !u.password ||
      u.searchParams.get('replicaSet') !== 'scottErpLocal' ||
      u.searchParams.get('authSource') !== c.ERP_DATABASE_NAME ||
      (c.ERP_MODE === 'LOCAL_TEST') !== c.ERP_DATABASE_NAME.startsWith('scott_erp_test_')
    ) {
      throw new Error('ERP_DATABASE_BOUNDARY_INVALID');
    }
  } else {
    // STAGING or PRODUCTION
    const appOriginUrl = new URL(c.ERP_APP_ORIGIN);
    if (appOriginUrl.protocol !== 'https:') {
      throw new Error('ERP_CONFIGURATION_INVALID');
    }
    if (c.ERP_MODE === 'PRODUCTION') {
      if (['localhost', '127.0.0.1', '127.0.0.2'].includes(appOriginUrl.hostname)) {
        throw new Error('ERP_CONFIGURATION_INVALID');
      }
      if (['localhost', '127.0.0.1', '127.0.0.2'].includes(u.hostname)) {
        throw new Error('ERP_DATABASE_BOUNDARY_INVALID');
      }
      const hasTls =
        u.protocol === 'mongodb+srv:' ||
        u.searchParams.get('tls') === 'true' ||
        u.searchParams.get('ssl') === 'true' ||
        u.searchParams.has('tlsCAFile');
      if (!hasTls) {
        throw new Error('ERP_DATABASE_BOUNDARY_INVALID');
      }
    }
    if (!u.username || !u.password) {
      throw new Error('ERP_DATABASE_BOUNDARY_INVALID');
    }
    if (u.pathname !== `/${c.ERP_DATABASE_NAME}`) {
      throw new Error('ERP_DATABASE_BOUNDARY_INVALID');
    }
  }

  return c;
}

export function config() {
  return validateConfig(process.env);
}
