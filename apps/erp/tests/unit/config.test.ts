import { describe, expect, it } from 'vitest';
import { validateConfig } from '@/server/config';
describe('local trust boundary', () => {
  it('accepts only the isolated configured local ERP', () =>
    expect(validateConfig(process.env).ERP_MODE).toBe('LOCAL_TEST'));
  for (const patch of [
    { ERP_FILE_ROOT: '../../apps/web/.local/media' },
    { ERP_DATABASE_NAME: 'scott_local' },
    { ERP_MODE: 'production' },
    { ERP_EXTERNAL_SENDS_ENABLED: 'true' },
    { ERP_APP_ORIGIN: 'https://localhost:3443' },
    { ERP_MONGODB_URI: 'mongodb://127.0.0.1:27018/scott_local' },
    { ERP_AI_PROVIDER: 'external' },
    { ERP_PUBLIC_WEBSITE_URL: 'javascript:alert(1)' },
    { ERP_PUBLIC_WEBSITE_URL: 'http://evil.example/' },
  ])
    it(`rejects ${Object.keys(patch)[0]}`, () =>
      expect(() => validateConfig({ ...process.env, ...patch })).toThrow());
  it('accepts a trusted local preview website URL when configured', () => {
    expect(
      validateConfig({ ...process.env, ERP_PUBLIC_WEBSITE_URL: 'http://127.0.0.1:4720/' })
        .ERP_PUBLIC_WEBSITE_URL,
    ).toBe('http://127.0.0.1:4720/');
  });
});
it('refuses operator/migration credentials in the runtime', () => {
  const uri = new URL(process.env.ERP_MONGODB_URI!);
  uri.username = 'erp_migrator';
  expect(() => validateConfig({ ...process.env, ERP_MONGODB_URI: uri.href })).toThrow();
});

describe('production and staging runtime boundaries', () => {
  const stagingEnv: NodeJS.ProcessEnv = {
    ...process.env,
    ERP_MODE: 'STAGING',
    ERP_APP_ORIGIN: 'https://staging-erp.scottcollege.edu.pk',
    ERP_DATABASE_NAME: 'scott_erp_staging',
    ERP_MONGODB_URI: [
      'mongodb://',
      'erp_staging_user:StagingPass123!',
      '@mongo-staging.internal:27017/scott_erp_staging?replicaSet=rsStaging&authSource=scott_erp_staging&tls=true',
    ].join(''),
    ERP_SESSION_SECRET: 'a'.repeat(96),
    ERP_FILE_ROOT: '.local/private-files',
    ERP_MAIL_HOST: 'smtp.staging.local',
    ERP_MAIL_PORT: '587',
    ERP_EXTERNAL_SENDS_ENABLED: 'false',
    ERP_AI_PROVIDER: 'disabled',
  };

  it('validates a correct STAGING environment', () => {
    const conf = validateConfig(stagingEnv);
    expect(conf.ERP_MODE).toBe('STAGING');
    expect(conf.ERP_APP_ORIGIN).toBe('https://staging-erp.scottcollege.edu.pk');
  });

  const productionEnv: NodeJS.ProcessEnv = {
    ...stagingEnv,
    ERP_MODE: 'PRODUCTION',
    ERP_APP_ORIGIN: 'https://erp.scottcollege.edu.pk',
    ERP_DATABASE_NAME: 'scott_erp_production',
    ERP_MONGODB_URI: [
      'mongodb://',
      'erp_prod_user:SuperSecureProdPass987!',
      '@mongo-prod.internal:27017/scott_erp_production?replicaSet=rsProd&authSource=scott_erp_production&tls=true',
    ].join(''),
    ERP_MAIL_HOST: 'smtp.sendgrid.net',
    ERP_MAIL_PORT: '465',
    ERP_MAIL_USER: 'apikey',
    ERP_MAIL_PASSWORD: 'SG.TestToken123',
    ERP_MAIL_SECURE: 'true',
    ERP_EXTERNAL_SENDS_ENABLED: 'true',
    ERP_ANTIVIRUS_PROVIDER: 'clamav',
  };

  it('validates a correct PRODUCTION environment', () => {
    const conf = validateConfig(productionEnv);
    expect(conf.ERP_MODE).toBe('PRODUCTION');
    expect(conf.ERP_ANTIVIRUS_PROVIDER).toBe('clamav');
  });

  it('rejects PRODUCTION with localhost origin or database', () => {
    expect(() =>
      validateConfig({ ...productionEnv, ERP_APP_ORIGIN: 'https://localhost:3443' }),
    ).toThrow();
    expect(() =>
      validateConfig({
        ...productionEnv,
        ERP_MONGODB_URI: [
          'mongodb://',
          'user:pass',
          '@127.0.0.1:27028/scott_erp_production?tls=true',
        ].join(''),
      }),
    ).toThrow();
  });

  it('rejects PRODUCTION without TLS on database', () => {
    expect(() =>
      validateConfig({
        ...productionEnv,
        ERP_MONGODB_URI: [
          'mongodb://',
          'user:pass',
          '@mongo-prod.internal:27017/scott_erp_production?replicaSet=rsProd',
        ].join(''),
      }),
    ).toThrow();
  });

  it('strictly rejects any external AI provider in production', () => {
    expect(() =>
      validateConfig({ ...productionEnv, ERP_AI_PROVIDER: 'gemini' as 'disabled' }),
    ).toThrow();
  });
});
