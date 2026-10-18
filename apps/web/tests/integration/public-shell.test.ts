import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { connectDb } from '@/lib/db/connection';
import { FacultyProfile, GalleryAlbum, GalleryItem, NewsArticle, Program } from '@/models';
import { getPublicShell } from '@/repositories/public-site';
process.env.MONGODB_URI = `mongodb://127.0.0.1:27018/scott_shell_test_${Date.now()}`;
beforeAll(async () => {
  await connectDb();
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await (await connectDb()).disconnect();
});
it('renders shell data without loading unrelated homepage collections or portraits', async () => {
  const spies = [FacultyProfile, GalleryAlbum, GalleryItem, NewsArticle, Program].map((model) =>
    vi.spyOn(model, 'find'),
  );
  const shell = await getPublicShell();
  expect(shell.unavailable).toBe(false);
  expect(shell.contact).toBeNull();
  for (const spy of spies) expect(spy).not.toHaveBeenCalled();
});
