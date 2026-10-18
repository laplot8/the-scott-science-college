import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const origin = 'http://localhost:3000';
const checks: { path: string; status: number }[] = [];
async function read(path: string, status: number | number[], redirect: RequestRedirect = 'follow') {
  const response = await fetch(origin + path, { redirect, signal: AbortSignal.timeout(15000) });
  assert(
    (Array.isArray(status) ? status : [status]).includes(response.status),
    `${path}: ${response.status}`,
  );
  checks.push({ path, status: response.status });
  return response;
}
for (const path of [
  '/',
  '/about',
  '/news',
  '/gallery',
  '/academics',
  '/faculty',
  '/contact',
  '/studio',
])
  await read(path, 200);
const gallery = await (await read('/api/gallery', 200)).json();
assert.equal(gallery.success, true);
assert(!JSON.stringify(gallery.data).includes('sourceReference'));
assert(!JSON.stringify(gallery.data).includes('approvedBy'));
await read('/api/gallery?limit=99', 422);
await read('/api/gallery?album=../studio', 422);
for (const path of [
  '/news/nonexistent-public-article',
  '/gallery/nonexistent-album',
  '/unknown-public-page',
  '/media/unapproved-file.png',
  '/api/media/aaaaaaaaaaaaaaaaaaaaaaaa',
  '/api/news/nonexistent-public-article/social-image',
  '/design-system',
]) {
  const response = await read(path, 404);
  if (path.startsWith('/news/') || path.startsWith('/gallery/')) {
    const html = await response.text();
    assert(html.includes('noindex'));
    assert(!html.includes('"@type":"NewsArticle"'));
  }
}
for (const path of [
  '/api/editor/news',
  '/api/editor/gallery/albums',
  '/api/editor/gallery/albums/aaaaaaaaaaaaaaaaaaaaaaaa',
  '/api/editor/content',
])
  await read(path, 401);
const preview = await read('/studio/news/aaaaaaaaaaaaaaaaaaaaaaaa/preview', [200, 307], 'manual');
if (preview.status === 307) assert(preview.headers.get('location')?.endsWith('/studio'));
else {
  const html = await preview.text();
  assert(html.includes('http-equiv="refresh" content="1;url=/studio"'));
  assert(html.includes('noindex'));
  assert(!html.includes('"@type":"NewsArticle"'));
  assert(!html.includes('article-body'));
}
await read('/api/health', 200);
await read('/sitemap.xml', 200);
const page = await (await read('/gallery', 200)).text();
assert(page.includes('College life,') && page.includes('in focus.'));
assert(page.includes('noindex'));
await writeFile(
  resolve('../../docs/evidence/phase-07-08/production-http.json'),
  JSON.stringify(
    {
      capturedAt: new Date().toISOString(),
      origin,
      checks,
      publicPhotoTotal: gallery.data.total,
      media:
        'Approval-checked private storage; missing files and unapproved references return 404.',
      detail: 'Missing article/album return actual HTTP 404, noindex and no NewsArticle schema.',
    },
    null,
    2,
  ) + '\n',
);
console.log(
  `PASS: ${checks.length} production HTTP checks. Approved public photos: ${gallery.data.total}.`,
);
