import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const origin = 'http://localhost:3000',
  checks: { path: string; status: number }[] = [];
async function read(path: string, status: number) {
  const response = await fetch(origin + path, { signal: AbortSignal.timeout(15000) });
  assert.equal(response.status, status, path);
  checks.push({ path, status: response.status });
  return response;
}
for (const path of [
  '/',
  '/contact',
  '/academics',
  '/about',
  '/news',
  '/gallery',
  '/report-a-problem',
  '/studio',
])
  await read(path, 200);
const contact = await (await read('/contact', 200)).text();
assert(contact.includes('Send a message.'));
assert(contact.includes('name="subject"'));
assert(contact.includes('name="phone"'));
assert(!contact.includes('<iframe'));
assert(contact.includes('noindex'));
const schemas = [
  ...contact.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
].map((v) => JSON.parse(v[1]));
assert(schemas.some((v) => v['@type'] === 'ContactPage'));
const programs = await (await read('/api/programs', 200)).json();
assert.equal(programs.success, true);
assert(!JSON.stringify(programs.data).includes('sourceReference'));
assert(!JSON.stringify(programs.data).includes('approvedBy'));
await read('/api/programs?q=physics&category=intermediate&page=1&limit=2', 200);
for (const path of [
  '/api/programs?limit=999',
  '/api/programs?category=unverified',
  '/api/programs?q%5B%24ne%5D=x',
])
  await read(path, 422);
for (const path of ['/api/editor/programs', '/api/editor/programs/aaaaaaaaaaaaaaaaaaaaaaaa'])
  await read(path, 401);
await read('/academics/nonexistent-program', 404);
await read('/api/health', 200);
const robots = await (await read('/robots.txt', 200)).text();
assert(robots.includes('Disallow: /'));
const academics = await (await read('/academics', 200)).text();
assert(academics.includes('Make room'));
assert(academics.includes('noindex'));
assert(academics.includes('CollectionPage'));
await mkdir(resolve('../../docs/evidence/phase-09-10'), { recursive: true });
await writeFile(
  resolve('../../docs/evidence/phase-09-10/production-http.json'),
  JSON.stringify(
    {
      capturedAt: new Date().toISOString(),
      origin,
      checks,
      publicPrograms: programs.data.total,
      indexing:
        'Disabled locally; explicit production flag, approved HTTPS origin and private-route exclusions are required.',
    },
    null,
    2,
  ) + '\n',
);
console.log(
  `PASS: ${checks.length} production HTTP checks. Public approved programs: ${programs.data.total}.`,
);
