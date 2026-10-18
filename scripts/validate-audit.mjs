import { readFile, readdir } from 'node:fs/promises';
for (const file of [
  'OLD_SITE_AUDIT.md',
  'CONTENT_MATRIX.md',
  'ASSET_REGISTER.md',
  'REDIRECTS.md',
  'NEEDS_COLLEGE_CONFIRMATION.md',
]) {
  if (!(await readFile(`docs/${file}`, 'utf8')).trim())
    throw new Error(`Missing audit document: ${file}`);
  console.log(`PASS: docs/${file}`);
}
const audit = await readFile('docs/OLD_SITE_AUDIT.md', 'utf8');
for (const path of [
  '/index/aboutus',
  '/index/courses',
  '/index/faculties',
  '/index/gallery',
  '/index/contactus',
  '/index/admission',
  '/index/career',
  '/index/result',
])
  if (!audit.includes(path)) throw new Error(`Missing source: ${path}`);
const manifest = JSON.parse(await readFile('content/source-manifest.json', 'utf8'));
if (new Set(manifest.assets.map((a) => a.sourceUrl)).size !== manifest.assets.length)
  throw new Error('Duplicate asset URLs');
if (
  manifest.assets.some(
    (a) =>
      a.downloadStatus !== 'pending-permission' ||
      a.rightsStatus !== 'needsVerification' ||
      a.retrievedAt ||
      a.sha256,
  )
)
  throw new Error('Unsupported asset approval/download claim');
if ((await readdir('apps/web/public/media/legacy')).some((f) => f !== '.gitkeep'))
  throw new Error('Unapproved asset download');
console.log(
  `PASS: eight internal routes plus Home reviewed; ${manifest.assets.length} unique pending assets; zero unapproved image files.`,
);
