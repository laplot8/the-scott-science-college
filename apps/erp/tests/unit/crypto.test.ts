import { expect, it } from 'vitest';
import { decrypt, encrypt, hashPassword, verifyPassword } from '@/server/identity/crypto';
it('uses salted memory-hard passwords and constant-time digest comparison', async () => {
  const password = 'Synthetic-password-long-enough',
    one = await hashPassword(password),
    two = await hashPassword(password);
  expect(one).not.toBe(two);
  expect(await verifyPassword(password, one)).toBe(true);
  expect(await verifyPassword('wrong', one)).toBe(false);
  expect(await verifyPassword(password, 'bad')).toBe(false);
});
it('authenticates encrypted outbox secrets', () => {
  const encrypted = encrypt('synthetic private payload');
  expect(encrypted).not.toContain('synthetic');
  expect(decrypt(encrypted)).toBe('synthetic private payload');
  const parts = encrypted.split('.');
  parts[2] = Buffer.from('tampered').toString('base64url');
  expect(() => decrypt(parts.join('.'))).toThrow();
});
