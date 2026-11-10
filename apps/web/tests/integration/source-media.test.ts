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
it.each([
  ['promotion', 'Approved promotion', 'Approved promotion', 89, 'a'],
  ['courtyard', 'Gallery', 'A college gathering in the Scott campus courtyard', 90, 'b'],
  [
    'campusEvent',
    'Scott College gallery photograph',
    'An outdoor gathering on the Scott College campus',
    91,
    'c',
  ],
] as const)(
  'gates %s by exact source, consent and matching bytes',
  async (key, alt, expectedAlt, seed, wrongHashCharacter) => {
    const asset = await AssetRecord.create({
      ...(await localImageFixture(seed)),
      sourceUrl: sourceMediaReferences[key],
      alt,
      rightsStatus: 'pending',
      consentRequired: true,
      consentApproved: true,
      approvedBy: new Types.ObjectId(),
    });
    expect((await getSourceMedia())[key]).toBeUndefined();
    asset.rightsStatus = 'approved';
    await asset.save();
    expect((await getSourceMedia())[key]).toMatchObject({
      src: `/api/media/${asset._id}`,
      alt: expectedAlt,
    });
    asset.consentApproved = false;
    await asset.save();
    expect((await getSourceMedia())[key]).toBeUndefined();
    asset.consentApproved = true;
    asset.sha256 = wrongHashCharacter.repeat(64);
    await asset.save();
    expect((await getSourceMedia())[key]).toBeUndefined();
  },
);
