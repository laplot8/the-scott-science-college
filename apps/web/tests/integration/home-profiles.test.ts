import { beforeAll, afterAll, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { connectDb } from '@/lib/db/connection';
import { FacultyProfile } from '@/models';
import { facultyDraftSchema } from '@/lib/content/directory';
import { createDirectory, updateDirectory } from '@/services/directory-editor';
import { approvedFaculty } from '@/repositories/directory';
process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/scott_home_scope_test_${Date.now()}`;
const actor = { _id: new Types.ObjectId(), role: 'Admin' };
beforeAll(async () => {
  await connectDb();
  for (const homeIntroduction of [true, false]) {
    const content = facultyDraftSchema.parse({
      title: `Synthetic ${homeIntroduction ? 'Home' : 'Directory'} Person`,
      slug: `synthetic-${homeIntroduction ? 'home' : 'directory'}-person`,
      position: 'Synthetic lecturer',
      department: 'Synthetic Science',
      homeIntroduction,
      leadershipGroup: 'board',
      qualifications: ['Synthetic qualification'],
      currentAppointmentVerified: true,
      consentApproved: true,
      verifiedUntil: new Date(Date.now() + 86400000).toISOString(),
      publishedAt: new Date(Date.now() - 60000).toISOString(),
      sourceReference: 'Synthetic isolated approval only',
      developmentOnly: false,
    });
    const draft = await createDirectory('faculty', content);
    await updateDirectory(
      'faculty',
      draft.id,
      { version: draft.version, action: 'publish', confirmAccuracy: true, content },
      actor,
    );
  }
});
afterAll(async () => {
  await (await connectDb()).disconnect();
});
it('loads only selected home introductions while retaining the complete default directory', async () => {
  expect((await approvedFaculty()).map((p) => p.slug).sort()).toEqual([
    'synthetic-directory-person',
    'synthetic-home-person',
  ]);
  expect((await approvedFaculty('home')).map((p) => p.slug)).toEqual(['synthetic-home-person']);
});
it('still withholds a selected home person immediately when consent is revoked', async () => {
  await FacultyProfile.updateOne(
    { slug: 'synthetic-home-person' },
    { $set: { consentApproved: false } },
  );
  expect(await approvedFaculty('home')).toEqual([]);
  expect((await approvedFaculty()).map((p) => p.slug)).toEqual(['synthetic-directory-person']);
});
