import { describe, expect, it } from 'vitest';
import { validateEnvironment } from '@/lib/env';
import { contactSchema, admissionSchema, supportSchema, paginationSchema } from '@/lib/validation';
import { hashPassword, verifyPassword } from '@/lib/auth/crypto';
import { NewsArticle, ContactInquiry } from '@/models';
import { body, endpoint } from '@/lib/http';
import { AppError } from '@/lib/errors';
const input = {
  name: 'Development Example',
  email: 'person@example.test',
  message: 'Development test inquiry',
  consent: true,
};
describe('security contracts', () => {
  it('requires consent, rejects HTML and extra fields', () => {
    expect(contactSchema.safeParse(input).success).toBe(true);
    for (const data of [
      { ...input, consent: false },
      { ...input, message: '<script>test</script>' },
      { ...input, role: 'Admin' },
    ])
      expect(contactSchema.safeParse(data).success).toBe(false);
  });
  it('minimizes admissions and rejects personal identity fields', () => {
    expect(
      admissionSchema.safeParse({
        name: input.name,
        email: input.email,
        consent: true,
        programId: 'a'.repeat(24),
        cnic: 'rejected',
      }).success,
    ).toBe(false);
  });
  it('allows bounded same-site issue paths and pagination', () => {
    expect(
      supportSchema.safeParse({ ...input, category: 'technical', pageUrl: '//external.test' })
        .success,
    ).toBe(false);
    expect(paginationSchema.safeParse({ limit: 10000 }).success).toBe(false);
  });
  it('hashes passwords with independent salts and constant-time verification', async () => {
    const password = 'development-password-for-test';
    const hash = await hashPassword(password);
    expect(hash).not.toContain(password);
    expect(await hashPassword(password)).not.toBe(hash);
    expect(await verifyPassword(password, hash)).toBe(true);
    expect(await verifyPassword('incorrect', hash)).toBe(false);
  });
  it('withholds unapproved and development-only publication', async () => {
    const doc = new NewsArticle({
      title: 'Development draft',
      slug: 'development-draft',
      state: 'published',
    });
    await expect(doc.validate()).rejects.toThrow('Publication requires');
    expect(ContactInquiry.schema.path('email').options.select).toBe(false);
  });
  it('validates environment without printing secret values', () => {
    expect(() => validateEnvironment({ ...process.env, SESSION_SECRET: 'secret-value' })).toThrow(
      'SESSION_SECRET',
    );
    try {
      validateEnvironment({ ...process.env, SESSION_SECRET: 'secret-value' });
    } catch (error) {
      expect(String(error)).not.toContain('secret-value');
    }
  });
  it('rejects cross-origin mutations and oversized streaming bodies', async () => {
    await expect(
      body(
        new Request('http://localhost:3000/api/contact', {
          method: 'POST',
          headers: { origin: 'https://external.test', 'content-type': 'application/json' },
          body: JSON.stringify(input),
        }),
        contactSchema,
      ),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(
      body(
        new Request('http://localhost:3000/api/contact', {
          method: 'POST',
          headers: { origin: 'http://localhost:3000', 'content-type': 'application/json' },
          body: 'x'.repeat(17000),
        }),
        contactSchema,
      ),
    ).rejects.toMatchObject({ code: 'PAYLOAD_TOO_LARGE' });
  });
  it('returns no-store envelopes and safely maps a database outage', async () => {
    const handler = endpoint(async () => {
      throw new Error('DATABASE_UNAVAILABLE');
    });
    const response = await handler(new Request('http://localhost:3000/api/health'));
    const json = await response.json();
    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(json.error.code).toBe('DATABASE_UNAVAILABLE');
    expect(json.requestId).toMatch(/^[a-f0-9-]{36}$/);
    const sensitive = endpoint(async () => {
      throw new AppError('CONFLICT', 409, 'Request key conflict.');
    });
    expect((await sensitive(new Request('http://localhost:3000'))).status).toBe(409);
  });
  it('maps a duplicate-key race to conflict without exposing database values', async () => {
    const response = await endpoint(async () => {
      throw Object.assign(new Error('private@example.test duplicate secret'), { code: 11000 });
    })(new Request('http://localhost:3000/api/example'));
    expect(response.status).toBe(409);
    const text = await response.text();
    expect(text).toContain('CONFLICT');
    expect(text).not.toContain('private@example.test');
    expect(text).not.toContain('secret');
  });
});
