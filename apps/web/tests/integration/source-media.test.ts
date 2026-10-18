import { afterAll, beforeAll, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import { AssetRecord } from '@/models';
import { getSourceMedia, sourceMediaReferences } from '@/repositories/source-media';
import { localImageFixture } from '../fixtures/media';
process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/scott_source_media_test_${Date.now()}`;
beforeAll(async () => {
  await connectDb();
});
afterAll(async () => {
  await (await connectDb()).disconnect();
});
it('selects exact source artwork only with approved rights, consent and matching bytes', async () => {
  const asset = await AssetRecord.create({
    ...(await localImageFixture(89)),
    sourceUrl: sourceMediaReferences.promotion,
    rightsStatus: 'pending',
    consentRequired: true,
    consentApproved: true,
    approvedBy: new Types.ObjectId(),
  });
  expect((await getSourceMedia()).promotion).toBeUndefined();
  asset.rightsStatus = 'approved';
  await asset.save();
  expect((await getSourceMedia()).promotion?.src).toBe(`/api/media/${asset._id}`);
  asset.consentApproved = false;
  await asset.save();
  expect((await getSourceMedia()).promotion).toBeUndefined();
  asset.consentApproved = true;
  asset.sha256 = 'a'.repeat(64);
  await asset.save();
  expect((await getSourceMedia()).promotion).toBeUndefined();
});
