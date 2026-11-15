import { describe, it, expect } from 'vitest';
import { newMfaSecret, totp, verifyTotp, base32, fromBase32 } from '@/lib/auth/crypto';

describe('WebsiteAdmin TOTP MFA Security', () => {
  it('generates compliant base32 secrets and roundtrips', () => {
    const secret = newMfaSecret();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    const decoded = fromBase32(secret);
    expect(decoded.length).toBe(20);
    expect(base32(decoded)).toBe(secret);
  });

  it('generates standard 6-digit TOTP codes and verifies within time window', () => {
    const secret = newMfaSecret();
    const currentStep = Math.floor(Date.now() / 30000);
    const code = totp(secret, currentStep);
    expect(code).toMatch(/^\d{6}$/);

    // Current step verifies
    expect(verifyTotp(secret, code)).toBe(currentStep);

    // Step +- 1 verifies with default window=1
    expect(verifyTotp(secret, totp(secret, currentStep - 1))).toBe(currentStep - 1);
    expect(verifyTotp(secret, totp(secret, currentStep + 1))).toBe(currentStep + 1);

    // Step +- 2 fails with window=1
    expect(verifyTotp(secret, totp(secret, currentStep - 2))).toBeNull();
    expect(verifyTotp(secret, totp(secret, currentStep + 2))).toBeNull();

    // Invalid codes fail
    expect(verifyTotp(secret, '000000')).toBeNull();
    expect(verifyTotp(secret, 'abcdef')).toBeNull();
    expect(verifyTotp(secret, '12345')).toBeNull();
  });
});
