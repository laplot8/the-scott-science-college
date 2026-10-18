import { beforeAll, afterAll, it, expect } from 'vitest';
import { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import { SiteSetting } from '@/models';
import { WebsiteRecord } from '@/models/website-record';
import { mutateSetting } from '@/services/studio-settings';
import { approvedSetting } from '@/repositories/public-site';
import { seoDefaultsSchema } from '@/lib/content/studio';
import { createWebsiteRecord, mutateWebsiteRecord } from '@/services/website-records';
import { noticeDraftSchema } from '@/lib/content/website-records';
import { approvedWebsiteNotices } from '@/repositories/website-records';
import { websiteRole, legacyRole } from '@/lib/auth/roles';
process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/scott_studio_test_${Date.now()}`;
const actor = { _id: new Types.ObjectId(), role: 'Admin' };
beforeAll(async () => {
  await connectDb();
  await SiteSetting.createIndexes();
  await WebsiteRecord.createIndexes();
});
afterAll(async () => {
  await (await connectDb()).disconnect();
});
it('normalizes explicit website roles while preserving existing access checks', () => {
  expect(legacyRole('WebsiteAdmin')).toBe('Admin');
  expect(legacyRole('WebsiteEditor')).toBe('Editor');
  expect(websiteRole('Admin')).toBe('WebsiteAdmin');
  expect(websiteRole('Editor')).toBe('WebsiteEditor');
});
it('settings enforce approval, CAS, expiry and recovery without restoring approval', async () => {
  const base = {
    key: 'seoDefaults' as const,
    version: -1,
    action: 'save-draft' as const,
    value: {
      title: 'Synthetic website title',
      description: 'Synthetic local website description for testing only.',
    },
    sourceReference: 'PRIVATE synthetic source',
    confirmAccuracy: false,
    expiresAt: null,
  };
  const draft = await mutateSetting(base, actor);
  expect(await approvedSetting('seoDefaults', seoDefaultsSchema)).toBeNull();
  await expect(
    mutateSetting(
      { ...base, version: draft.version, action: 'publish', confirmAccuracy: true },
      { ...actor, role: 'Editor' },
    ),
  ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  const published = await mutateSetting(
    { ...base, version: draft.version, action: 'publish', confirmAccuracy: true },
    actor,
  );
  expect((await approvedSetting('seoDefaults', seoDefaultsSchema))?.title).toBe(
    'Synthetic website title',
  );
  await expect(mutateSetting({ ...base, version: draft.version }, actor)).rejects.toMatchObject({
    code: 'CONFLICT',
  });
  const archived = await mutateSetting(
    { ...base, version: published.version, action: 'archive' },
    actor,
  );
  expect(await approvedSetting('seoDefaults', seoDefaultsSchema)).toBeNull();
  const restored = await mutateSetting(
    { ...base, version: archived.version, action: 'restore', revision: 0 },
    actor,
  );
  expect(restored.state).toBe('draft');
  expect(restored.value).toEqual(base.value);
  await expect(
    mutateSetting(
      {
        ...base,
        version: restored.version,
        action: 'publish',
        confirmAccuracy: true,
        expiresAt: new Date(Date.now() - 1000).toISOString(),
      },
      actor,
    ),
  ).rejects.toMatchObject({ code: 'VERIFICATION_REQUIRED' });
  const row = await SiteSetting.findOne().select('+history');
  expect(row!.get('history')).toHaveLength(4);
  expect(String(row!.get('history')![0].actorId)).toBe(String(actor._id));
});
it('announcements publish into safe public data and edits immediately withdraw them', async () => {
  const content = noticeDraftSchema.parse({
    title: 'Synthetic local announcement',
    slug: 'studio-notice',
    body: 'Synthetic local public notice text for the test only.',
    developmentOnly: false,
    sourceReference: 'PRIVATE synthetic source',
    publishedAt: new Date(Date.now() - 60000).toISOString(),
  });
  const row = await createWebsiteRecord('notices', content, actor);
  expect(await approvedWebsiteNotices()).toEqual([]);
  await mutateWebsiteRecord(
    'notices',
    row.id,
    { version: 0, action: 'publish', confirmAccuracy: true, content },
    actor,
  );
  expect((await approvedWebsiteNotices())[0].body).toBe(content.body);
  expect(JSON.stringify(await approvedWebsiteNotices())).not.toContain('PRIVATE');
  await mutateWebsiteRecord(
    'notices',
    row.id,
    { version: 1, action: 'save-draft', confirmAccuracy: false, content },
    actor,
  );
  expect(await approvedWebsiteNotices()).toEqual([]);
});
it('announcement sort order controls the banner priority', async () => {
  for (const order of [20, 1]) {
    const content = noticeDraftSchema.parse({
      title: `Synthetic priority ${order}`,
      slug: `priority-${order}`,
      body: 'Synthetic announcement priority test content.',
      sortOrder: order,
      developmentOnly: false,
      sourceReference: 'Synthetic test source',
      publishedAt: new Date(Date.now() - 60000).toISOString(),
    });
    const row = await createWebsiteRecord('notices', content, actor);
    await mutateWebsiteRecord(
      'notices',
      row.id,
      { version: 0, action: 'publish', confirmAccuracy: true, content },
      actor,
    );
  }
  expect((await approvedWebsiteNotices()).map((row) => row.title)).toEqual([
    'Synthetic priority 1',
    'Synthetic priority 20',
  ]);
});
