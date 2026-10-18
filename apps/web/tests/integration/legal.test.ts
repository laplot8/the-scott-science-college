import { beforeAll, afterAll, it, expect } from 'vitest';
import { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import { WebsiteRecord } from '@/models/website-record';
import { createWebsiteRecord, mutateWebsiteRecord } from '@/services/website-records';
import { privacyTemplate, termsTemplate } from '@/lib/content/legal';
import { getPrivacy, getTerms } from '@/repositories/legal';
process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/scott_legal_test_${Date.now()}`;
const actor = { _id: new Types.ObjectId(), role: 'Admin' };
beforeAll(async () => {
  await connectDb();
  await WebsiteRecord.createIndexes();
});
it('Terms requires legal/IP/conduct/link approval and archive recovery never restores publication', async () => {
  const content = {
      ...termsTemplate(),
      developmentOnly: false,
      publishedAt: new Date(Date.now() - 60000).toISOString(),
      sourceReference: 'PRIVATE synthetic source',
    },
    row = await createWebsiteRecord('terms', content, actor);
  await expect(
    mutateWebsiteRecord(
      'terms',
      row.id,
      { version: 0, action: 'publish', confirmAccuracy: true, content },
      actor,
    ),
  ).rejects.toMatchObject({ code: 'VERIFICATION_REQUIRED' });
  const approved = {
    ...content,
    institutionalReviewConfirmed: true,
    intellectualPropertyConfirmed: true,
    submissionConductConfirmed: true,
    externalLinksConfirmed: true,
    rightsPolicy: 'PRIVATE synthetic rights register',
    reviewReference: 'PRIVATE synthetic legal review',
  };
  const published = await mutateWebsiteRecord(
    'terms',
    row.id,
    { version: 0, action: 'publish', confirmAccuracy: true, content: approved },
    actor,
  );
  expect((await getTerms()).approved).toBe(true);
  expect(JSON.stringify(await getTerms())).not.toContain('PRIVATE');
  const archived = await mutateWebsiteRecord(
    'terms',
    row.id,
    { version: published.version, action: 'archive', confirmAccuracy: false },
    actor,
  );
  expect((await getTerms()).approved).toBe(false);
  const restored = await mutateWebsiteRecord(
    'terms',
    row.id,
    { version: archived.version, action: 'restore', revision: 0, confirmAccuracy: false },
    actor,
  );
  expect(restored.state).toBe('draft');
  expect(restored.content.title).toBe(content.title);
});
afterAll(async () => {
  await (await connectDb()).disconnect();
});
it('requires separate legal signoff and limits the public legal DTO to reviewed visible content', async () => {
  const content = {
    ...privacyTemplate(),
    developmentOnly: false,
    publishedAt: new Date(Date.now() - 60000).toISOString(),
    sourceReference: 'PRIVATE synthetic test source',
  };
  const row = await createWebsiteRecord('privacy', content, actor);
  await expect(
    mutateWebsiteRecord(
      'privacy',
      row.id,
      { version: 0, action: 'publish', confirmAccuracy: true, content },
      actor,
    ),
  ).rejects.toMatchObject({ code: 'VERIFICATION_REQUIRED' });
  const approved = {
    ...content,
    institutionalReviewConfirmed: true,
    collectionMappingConfirmed: true,
    retentionConfirmed: true,
    processorsConfirmed: true,
    minorsConfirmed: true,
    contactConfirmed: true,
    retentionPolicy: 'PRIVATE synthetic review, not college policy',
    processorRegister: 'PRIVATE synthetic providers',
    privacyContact: 'PRIVATE synthetic contact',
    minorPolicy: 'PRIVATE synthetic guardian review',
    reviewReference: 'PRIVATE synthetic legal signoff',
  };
  await mutateWebsiteRecord(
    'privacy',
    row.id,
    { version: 0, action: 'publish', confirmAccuracy: true, content: approved },
    actor,
  );
  const dto = await getPrivacy();
  expect(dto.approved).toBe(true);
  expect(JSON.stringify(dto)).not.toContain('PRIVATE');
  expect(dto.content?.effectiveDate).toBeNull();
  await mutateWebsiteRecord(
    'privacy',
    row.id,
    { version: 1, action: 'archive', confirmAccuracy: false },
    actor,
  );
  expect((await getPrivacy()).approved).toBe(false);
});
