import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const checks: { origin: string; path: string; status: number }[] = [];
async function read(origin: string, path: string, status = 200) {
  const response = await fetch(origin + path, { signal: AbortSignal.timeout(15000) });
  assert.equal(response.status, status, `${origin}${path}`);
  checks.push({ origin, path, status: response.status });
  return response;
}
const origin = 'http://localhost:3000';
for (const path of [
  '/',
  '/admissions',
  '/admissions/apply',
  '/admissions/track',
  '/academics',
  '/contact',
  '/about',
  '/news',
  '/gallery',
  '/contact?category=admissions#consent',
  '/studio',
  '/api/health',
])
  await read(origin, path);
const admissions = await (await read(origin, '/admissions')).text();
assert(admissions.includes('Contact admissions to confirm current intake'));
assert(!admissions.includes('Admissions open'));
assert(
  admissions.includes('href="/admissions/apply"') &&
    admissions.includes('href="/admissions/track"'),
);
assert(admissions.includes('http://localhost:3000/admissions'));
assert(admissions.includes('WebPage') && admissions.includes('noindex'));
assert(!admissions.includes('sourceReferences'));
for (const path of [
  '/admissions/apply?program=private',
  '/admissions/track?reference=SC-private&token=private',
]) {
  const html = await (await read(origin, path)).text();
  assert(/name="robots" content="noindex/.test(html));
  const main = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1];
  assert(main);
  // Next serializes the caller's requested URL in its navigation payload; the page
  // must not use that query as a lookup or render a private status/reference.
  assert(!main.includes('<form') && !main.includes('SC-private'));
}
for (const path of [
  '/academics/missing-program',
  '/academics/INVALID',
  '/api/programs/missing-program/social-image',
])
  await read(origin, path, 404);
for (const path of ['/api/editor/admissions', '/api/editor/programs'])
  await read(origin, path, 401);
const publicPrograms = await (await read(origin, '/api/programs')).json();
assert.equal(publicPrograms.data.total, 0);
const robots = await (await read(origin, '/robots.txt')).text();
assert(robots.includes('Disallow: /'));
const stylesheet = admissions.match(/href="([^" ]+\.css(?:\?[^" ]*)?)"/);
assert(stylesheet);
await read(origin, stylesheet[1].replaceAll('&amp;', '&'));
const fixtureOrigin = 'http://localhost:3600';
const program = await (await read(fixtureOrigin, '/academics/synthetic-science')).text();
assert(program.includes('Synthetic structure revised through the CMS.'));
assert(!program.includes('Synthetic approved program structure.'));
assert(program.includes('"@type":"Course"') && program.includes('BreadcrumbList'));
assert(program.includes('http://localhost:3600/academics/synthetic-science'));
assert(!program.includes('Private synthetic program approval'));
const approved = await (await read(fixtureOrigin, '/admissions?program=synthetic-science')).text();
assert(approved.includes('Admissions open') && approved.includes('Synthetic document requirement'));
assert(!approved.includes('Private synthetic admissions approval'));
const image = await read(fixtureOrigin, '/api/programs/synthetic-science/social-image');
assert(image.headers.get('content-type')?.includes('image/png'));
const bytes = Buffer.from(await image.arrayBuffer());
assert.equal(bytes.readUInt32BE(16), 1200);
assert.equal(bytes.readUInt32BE(20), 630);
const media =
  program.match(/src="(\/api\/media\/[a-f0-9]{24})"/) ??
  program.match(/%2Fapi%2Fmedia%2F([a-f0-9]{24})/);
assert(media);
await read(fixtureOrigin, media[1].startsWith('/') ? media[1] : `/api/media/${media[1]}`);
for (const slug of ['synthetic-private', 'synthetic-future', 'synthetic-archived'])
  await read(fixtureOrigin, `/academics/${slug}`, 404);
const output = resolve('../../docs/evidence/phase-11-12');
await mkdir(output, { recursive: true });
await writeFile(
  resolve(output, 'production-http.json'),
  JSON.stringify(
    {
      capturedAt: new Date().toISOString(),
      checks,
      publicPrograms: publicPrograms.data.total,
      fixtureContext:
        'Port 3600 uses isolated synthetic acceptance data only. No real offering, intake, scholarship or media rights were approved.',
    },
    null,
    2,
  ) + '\n',
);
console.log(
  `PASS: ${checks.length} production HTTP checks; normal database has ${publicPrograms.data.total} approved programs. Synthetic detail and intake verified separately.`,
);
