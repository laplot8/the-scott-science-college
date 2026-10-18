import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const origin = 'http://localhost:3000';
const checks: { path: string; status: number }[] = [];
async function read(path: string, expected: number) {
  const response = await fetch(origin + path, { signal: AbortSignal.timeout(15000) });
  assert.equal(response.status, expected, path);
  checks.push({ path, status: response.status });
  return response;
}
for (const path of [
  '/',
  '/about',
  '/news',
  '/news?q=physics&type=academic&page=1&limit=2',
  '/academics',
  '/faculty',
  '/contact',
  '/studio',
])
  await read(path, 200);
for (const path of ['/design-system', '/unknown-public-page']) await read(path, 404);
await read('/api/health', 200);
const sitemap = await (await read('/sitemap.xml', 200)).text();
assert(sitemap.includes('<urlset'));
assert(!sitemap.includes('<loc>http://localhost'));
const news = await (await read('/api/news', 200)).json();
assert.equal(news.success, true);
assert(!JSON.stringify(news.data).includes('sourceReference'));
assert(!JSON.stringify(news.data).includes('approvedBy'));
await read('/api/news?q=physics&type=academic&limit=2&page=1', 200);
for (const path of [
  '/api/news?limit=999',
  '/api/news?category=../studio',
  '/api/news?q%5B%24ne%5D=x',
])
  await read(path, 422);
for (const path of [
  '/api/editor/news',
  '/api/editor/news/aaaaaaaaaaaaaaaaaaaaaaaa',
  '/api/editor/news/categories',
  '/api/editor/content',
])
  await read(path, 401);
const about = await (await read('/about', 200)).text();
assert(about.includes('About Scott.'));
assert(!about.includes('10+ years'));
const schema = JSON.parse(
  about.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? '{}',
);
assert.equal(schema['@type'], 'AboutPage');
assert.equal(schema.url, `${origin}/about`);
const missing = await fetch(`${origin}/news/nonexistent-public-article`);
const missingHtml = await missing.text();
assert([200, 404].includes(missing.status));
assert(missingHtml.includes('noindex'));
assert(!missingHtml.includes('"@type":"NewsArticle"'));
checks.push({ path: '/news/nonexistent-public-article', status: missing.status });
await writeFile(
  resolve('../../docs/evidence/phase-05-06/production-http.json'),
  JSON.stringify(
    {
      capturedAt: new Date().toISOString(),
      origin,
      checks,
      publicNewsTotal: news.data.total,
      missingDetail: 'Not-found view with noindex; no article schema or content.',
    },
    null,
    2,
  ) + '\n',
);
console.log(
  `PASS: ${checks.length} production HTTP checks, About schema, public News fields and protected editor endpoints. Public articles: ${news.data.total}.`,
);
