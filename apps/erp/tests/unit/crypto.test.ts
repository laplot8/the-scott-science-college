import { expect, it } from 'vitest';
import {
  base32,
  decrypt,
  encrypt,
  hashPassword,
  totp,
  validCounter,
  verifyPassword,
} from '@/server/identity/crypto';
it('implements the published RFC6238 SHA1 test vectors', () => {
  const secret = base32(Buffer.from('12345678901234567890'));
  for (const [time, expected] of [
    [59, '94287082'],
    [1111111109, '07081804'],
    [1111111111, '14050471'],
    [1234567890, '89005924'],
    [2000000000, '69279037'],
    [20000000000, '65353130'],
  ] as const)
    expect(totp(secret, time * 1000, 8)).toBe(expected);
});
it('rejects stale/malformed TOTP and accepts a bounded drift', () => {
  const secret = base32(Buffer.alloc(20, 3)),
    at = 1234567890000;
  expect(validCounter(secret, totp(secret, at), at)).toBe(Math.floor(at / 30000));
  expect(validCounter(secret, totp(secret, at - 90000), at)).toBe(null);
  expect(validCounter(secret, 'abcdef', at)).toBe(null);
});
it('uses salted memory-hard passwords and constant-time digest comparison', async () => {
  const password = 'Synthetic-password-long-enough',
    one = await hashPassword(password),
    two = await hashPassword(password);
  expect(one).not.toBe(two);
  expect(await verifyPassword(password, one)).toBe(true);
  expect(await verifyPassword('wrong', one)).toBe(false);
  expect(await verifyPassword(password, 'bad')).toBe(false);
});
it('authenticates encrypted recovery/MFA/outbox secrets', () => {
  const encrypted = encrypt('synthetic private payload');
  expect(encrypted).not.toContain('synthetic');
  expect(decrypt(encrypted)).toBe('synthetic private payload');
  const parts = encrypted.split('.');
  parts[2] = Buffer.from('tampered').toString('base64url');
  expect(() => decrypt(parts.join('.'))).toThrow();
});
