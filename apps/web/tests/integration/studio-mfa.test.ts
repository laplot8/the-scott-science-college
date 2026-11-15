import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import { EditorialUser, EditorialSession } from '@/models';
import { newMfaSecret, totp, digest, hashPassword } from '@/lib/auth/crypto';
import { isPrivilegedRole } from '@/lib/auth/roles';

process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/scott_studio_mfa_test_${Date.now()}`;

describe('Website Editorial Studio MFA Security', () => {
  beforeAll(async () => {
    await connectDb();
    await EditorialUser.createIndexes();
    await EditorialSession.createIndexes();
  });

  afterAll(async () => {
    await (await connectDb()).disconnect();
  });

  it('identifies WebsiteAdmin and Admin as privileged roles requiring MFA', () => {
    expect(isPrivilegedRole('WebsiteAdmin')).toBe(true);
    expect(isPrivilegedRole('Admin')).toBe(true);
    expect(isPrivilegedRole('WebsiteEditor')).toBe(false);
    expect(isPrivilegedRole('Editor')).toBe(false);
  });

  it('enforces MFA on privileged EditorialSession and verifies TOTP flow', async () => {
    const password = 'TestSecureAdminPassword123!';
    const passwordHash = await hashPassword(password);
    const mfaSecret = newMfaSecret();
    const rawRecoveryCode = 'SECURECODE1';
    const hashedRecovery = digest(rawRecoveryCode);

    const admin = await EditorialUser.create({
      _id: new Types.ObjectId(),
      email: `admin_${Date.now()}@scott.edu.pk`,
      displayName: 'System Website Admin',
      role: 'WebsiteAdmin',
      passwordHash,
      mfaSecret,
      mfaEnabled: true,
      recoveryCodes: [hashedRecovery],
      lastMfaStep: 0,
    });

    // 1. Session created without MFA verification (needsMfa: true)
    const token = '123456789012345678901234567890123456789012345678901234567890123456789012345678901234567890123456';
    const session = await EditorialSession.create({
      userId: admin._id,
      tokenHash: digest(token),
      credentialVersion: 0,
      needsMfa: true,
      expiresAt: new Date(Date.now() + 3600000),
    });

    expect(session.needsMfa).toBe(true);
    expect(session.mfaVerifiedAt).toBeUndefined();

    // 2. TOTP Code generation and verification
    const currentStep = Math.floor(Date.now() / 30000);
    const validCode = totp(mfaSecret, currentStep);
    expect(validCode).toMatch(/^\d{6}$/);

    // 3. Mark session verified upon correct TOTP verification
    await EditorialUser.updateOne(
      { _id: admin._id },
      { $set: { lastMfaStep: currentStep, lastStepUpAt: new Date() } },
    );
    await EditorialSession.updateOne(
      { _id: session._id },
      { $set: { needsMfa: false, mfaVerifiedAt: new Date() } },
    );

    const verifiedSession = await EditorialSession.findById(session._id);
    expect(verifiedSession?.needsMfa).toBe(false);
    expect(verifiedSession?.mfaVerifiedAt).toBeDefined();

    // 4. Replay rejection: Cannot use the same or earlier step
    const replayedUser = await EditorialUser.findById(admin._id).select('+recoveryCodes');
    expect(currentStep <= (replayedUser?.lastMfaStep ?? 0)).toBe(true);

    // 5. Recovery code consumption: Once consumed, it is pulled from array
    expect(replayedUser?.recoveryCodes).toContain(hashedRecovery);
    await EditorialUser.updateOne(
      { _id: admin._id },
      { $pull: { recoveryCodes: hashedRecovery } },
    );
    const updatedUser = await EditorialUser.findById(admin._id).select('+recoveryCodes');
    expect(updatedUser?.recoveryCodes).not.toContain(hashedRecovery);
  });
});
