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
