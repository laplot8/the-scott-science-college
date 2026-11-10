import 'server-only';
import { z } from 'zod';
import { resolvePublicWebsiteUrl } from '@/lib/public-website-url';
const configSchema = z.object({
  ERP_MODE: z.enum(['DEMO', 'LOCAL_TEST']),
  ERP_APP_ORIGIN: z.enum(['https://127.0.0.2:3443', 'https://127.0.0.2:3444']),
  ERP_PUBLIC_WEBSITE_URL: z.string().trim().min(1).optional(),
  ERP_DATABASE_NAME: z.string().regex(/^scott_erp_(demo|test_[a-z0-9_]+)$/),
  ERP_MONGODB_URI: z.string().min(1),
  ERP_SESSION_SECRET: z.string().regex(/^[a-f0-9]{96}$/),
  ERP_FILE_ROOT: z.literal('.local/private-files').default('.local/private-files'),
  ERP_MAIL_HOST: z.literal('127.0.0.2'),
  ERP_MAIL_PORT: z.coerce.number().refine((v) => v === 1035),
  ERP_EXTERNAL_SENDS_ENABLED: z.literal('false'),
  ERP_AI_PROVIDER: z.literal('disabled'),
  ERP_AI_LOCAL_ADAPTER: z.enum(['disabled', 'deterministic']).default('disabled'),
});
export function validateConfig(input: NodeJS.ProcessEnv) {
  const parsed = configSchema.safeParse(input);
  if (!parsed.success) throw new Error('ERP_CONFIGURATION_INVALID');
  const c = parsed.data;
  if (c.ERP_PUBLIC_WEBSITE_URL && !resolvePublicWebsiteUrl(input)) {
    throw new Error('ERP_CONFIGURATION_INVALID');
  }
  const u = new URL(c.ERP_MONGODB_URI);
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
  )
    throw new Error('ERP_DATABASE_BOUNDARY_INVALID');
  return c;
}
export function config() {
  return validateConfig(process.env);
}
