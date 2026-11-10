import { z } from '@/lib/validation/runtime';
import { portalSignInUrl } from '@/lib/portal';
const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  ERP_PORTAL_ORIGIN: z.string().optional(),
  APP_URL: z.url().default('http://localhost:3000'),
  LOCAL_CONTAINER_STAGING: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  PUBLIC_INDEXING: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  MONGODB_URI: z.string().regex(/^mongodb(?:\+srv)?:\/\//),
  MEDIA_ROOT: z.string().trim().min(1).optional(),
  SESSION_SECRET: z.string().min(48),
  SMTP_HOST: z.string().min(1),
  CLAMAV_HOST: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().min(1).optional(),
  ),
  CLAMAV_PORT: z.coerce.number().int().min(1).max(65535).default(3310),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535),
  SMTP_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  EMAIL_FROM: z
    .string()
    .min(1)
    .refine((v) => !/[\r\n]/.test(v)),
  EDITORIAL_EMAIL: z.email(),
  TRUST_PROXY: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});
export function validateEnvironment(input: Record<string, string | undefined>) {
  const result = schema.safeParse(input);
  if (!result.success)
    throw new Error(
      'Invalid environment keys: ' +
        [...new Set(result.error.issues.map((i) => i.path.join('.')))].join(', '),
    );
  const value = result.data;
  portalSignInUrl(value.ERP_PORTAL_ORIGIN, value.APP_URL);
  const local =
    ['localhost', '127.0.0.1', '[::1]'].includes(new URL(value.APP_URL).hostname) &&
    (['localhost', '127.0.0.1', '::1'].includes(value.SMTP_HOST) ||
      (value.LOCAL_CONTAINER_STAGING &&
        value.SMTP_HOST === 'mailpit' &&
        value.MONGODB_URI === 'mongodb://mongo:27017/scott_local_staging'));
  if (
    value.NODE_ENV === 'production' &&
    ((!local && (!value.APP_URL.startsWith('https://') || !value.SMTP_SECURE)) ||
      value.SESSION_SECRET === 'x'.repeat(64))
  ) {
    throw new Error(
      'Production outside loopback requires HTTPS, secure SMTP, and a private session secret',
    );
  }
  return value;
}
let cached: ReturnType<typeof validateEnvironment> | undefined;
export function env() {
  return (cached ??= validateEnvironment(process.env));
}
