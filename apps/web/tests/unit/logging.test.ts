import { it, expect, vi } from 'vitest';
import { logEvent } from '@/lib/logging';
import { validateEnvironment } from '@/lib/env';
it('enforces redaction at runtime, including unexpected metadata properties and unsafe strings', () => {
  const spy = vi.spyOn(console, 'info').mockImplementation(() => {});
  try {
    const metadata = {
      requestId: '12345678-1234-1234-1234-123456789abc',
      code: 'UNAUTHORIZED',
      status: 401,
      email: 'private@example.test',
      password: 'PRIVATE',
      message: 'PRIVATE',
    };
    logEvent('request_failed', metadata);
    expect(JSON.parse(spy.mock.calls[0][0])).toMatchObject({
      event: 'request_failed',
      code: 'UNAUTHORIZED',
      status: 401,
    });
    expect(spy.mock.calls[0][0]).not.toContain('PRIVATE');
    expect(spy.mock.calls[0][0]).not.toContain('@');
    logEvent('request_failed', {
      requestId: 'PRIVATE token',
      code: 'private@example.test',
      status: 999,
    });
    expect(JSON.parse(spy.mock.calls[1][0])).toEqual({
      timestamp: expect.any(String),
      event: 'request_failed',
    });
    logEvent('private@example.test');
    expect(JSON.parse(spy.mock.calls[2][0]).event).toBe('operational_event');
  } finally {
    spy.mockRestore();
  }
});
it('allows only the explicit isolated local container staging topology without weakening public production validation', () => {
  const local = {
    ...process.env,
    NODE_ENV: 'production',
    APP_URL: 'http://localhost:4400',
    MONGODB_URI: 'mongodb://mongo:27017/scott_local_staging',
    SMTP_HOST: 'mailpit',
    SMTP_SECURE: 'false',
    LOCAL_CONTAINER_STAGING: 'true',
  };
  expect(validateEnvironment(local).LOCAL_CONTAINER_STAGING).toBe(true);
  expect(() => validateEnvironment({ ...local, APP_URL: 'http://college.example' })).toThrow(
    'HTTPS',
  );
  expect(() =>
    validateEnvironment({ ...local, MONGODB_URI: 'mongodb://mongo:27017/real_college' }),
  ).toThrow('HTTPS');
  expect(() => validateEnvironment({ ...local, LOCAL_CONTAINER_STAGING: 'false' })).toThrow(
    'HTTPS',
  );
});
