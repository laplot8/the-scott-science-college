import { afterAll, beforeAll, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import { AssetRecord } from '@/models';
import { approvedOptimizedImage } from '@/lib/media/optimized';
import { localImageFixture } from '../fixtures/media';
process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/scott_image_gate_test_${Date.now()}`;
beforeAll(async () => {
  await connectDb();
});
afterAll(async () => {
  await (await connectDb()).disconnect();
});
it('checks live consent, rights and original hash before serving even a warm derivative', async () => {
  const asset = await AssetRecord.create({
    ...(await localImageFixture(178, 200, 100)),
    rightsStatus: 'approved',
    approvedBy: new Types.ObjectId(),
    consentRequired: true,
    consentApproved: true,
  });
  const first = await approvedOptimizedImage(String(asset._id), 256);
  expect(first.bytes.toString('ascii', 8, 12)).toBe('WEBP');
  expect((await approvedOptimizedImage(String(asset._id), 256)).cache).toBe('HIT');
  asset.consentApproved = false;
  await asset.save();
  await expect(approvedOptimizedImage(String(asset._id), 256)).rejects.toMatchObject({
    status: 404,
  });
  asset.consentApproved = true;
  asset.rightsStatus = 'pending';
  await asset.save();
  await expect(approvedOptimizedImage(String(asset._id), 256)).rejects.toMatchObject({
    status: 404,
  });
  asset.rightsStatus = 'approved';
  asset.sha256 = 'a'.repeat(64);
  await asset.save();
  await expect(approvedOptimizedImage(String(asset._id), 256)).rejects.toMatchObject({
    status: 404,
  });
}, 60000);
it('rejects arbitrary resize widths before doing media work', async () => {
  await expect(approvedOptimizedImage('not-an-id', 99999)).rejects.toMatchObject({ status: 400 });
});
