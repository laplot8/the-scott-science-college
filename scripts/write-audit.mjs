import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const evidence = new URL('../docs/evidence/', import.meta.url);
const assets = new Map();
for (const name of await readdir(evidence)) {
  if (!name.endsWith('.json') || name.includes('responsive')) continue;
  const page = JSON.parse(await readFile(new URL(name, evidence), 'utf8'));
  for (const image of page.images ?? []) {
    if (!/^https:\/\/scott.edu.pk\//.test(image.url)) continue;
    const previous = assets.get(image.url);
    assets.set(image.url, {
      ...image,
      width: image.width || previous?.width || null,
      height: image.height || previous?.height || null,
      pages: [...new Set([...(previous?.pages ?? []), page.url])],
    });
  }
}
const gallery = [
  '77305542ac33ea0d60c064c29f9dfc25',
  'd5ba72743772f0ac7a486654e99e65a9',
  'b5a2dc2385ec45a96caa4b0ad3e9a2d4',
  '3a85d28d53955c8e19a04a94daf81278',
  '71d76cc0aaa5e95957f03e85614f6515',
  '7c5893df878948390ebcda3ce2801a58',
  'ea50f6fd88fc7a95e544fd7cc497d7de',
  '3dde10d4c61654a9cae6300fc295f942',
  '3cfc0a3b6836b6f98191cc89d0a478c8',
  '92424f22085718e991a8063bad4e645c',
];
for (const id of gallery) {
  const url = `https://scott.edu.pk/uploads/gallery/${id}.jpeg`;
  if (!assets.has(url))
    assets.set(url, {
      url,
      alt: 'Gallery (caption requires review)',
      width: null,
      height: null,
      pages: ['https://scott.edu.pk/index/gallery'],
    });
}
const manifest = [...assets.values()].map((a, i) => ({
  id: `legacy-${i + 1}`,
  sourceUrl: a.url,
  observedOn: '2026-10-14',
  sourcePages: a.pages,
  suggestedFilename: `${/logo/i.test(a.url) ? 'college-logo' : /gallery|thumb/i.test(a.url) ? 'legacy-gallery' : /team|whatsapp/i.test(a.url) ? 'legacy-portrait' : 'legacy-image'}-${createHash('sha256').update(a.url).digest('hex').slice(0, 12)}${new URL(a.url).pathname.match(/\.[a-z]+$/i)?.[0] ?? '.bin'}`,
  width: a.width,
  height: a.height,
  legacyAlt: a.alt,
  downloadStatus: 'pending-permission',
  rightsStatus: 'needsVerification',
  consentStatus: 'needsVerification',
  retrievedAt: null,
  sha256: null,
}));
await mkdir(new URL('../content/', import.meta.url), { recursive: true });
await mkdir(new URL('../apps/web/public/media/legacy/', import.meta.url), { recursive: true });
await writeFile(
  new URL('../content/source-manifest.json', import.meta.url),
  JSON.stringify(
    {
      auditedOn: '2026-10-14',
      policy:
        'Public availability does not establish reuse rights. No image files downloaded. Hashes of suggested filenames identify source URLs, not image bytes. Null dimensions mean not verified.',
      assets: manifest,
    },
    null,
    2,
  ) + '\n',
);
await writeFile(new URL('../apps/web/public/media/legacy/.gitkeep', import.meta.url), '');
await writeFile(
  new URL('../docs/ASSET_REGISTER.md', import.meta.url),
  '# Legacy Asset Register\n\nAudited 14 October 2026. See [source manifest](../content/source-manifest.json) and browser evidence in `docs/evidence/`. URLs were observed in image elements or gallery links. Natural dimensions are recorded only when loaded; null means **not verified**. Initial DOM captures can precede image and gallery loading. No images have been downloaded or published: reuse rights and identifiable-person consent require college approval. Logos must remain original and undistorted.\n\nAfter permission: fetch originals at a sensible rate, verify MIME and dimensions, compute SHA-256 over bytes to deduplicate, retain raw files, and record any derivative separately. Suggested names below are deterministic source-URL identifiers, not content hashes.\n\n| ID | Source | Suggested filename | Dimensions | Rights / consent |\n| --- | --- | --- | --- | --- |\n' +
    manifest
      .map(
        (a) =>
          `| ${a.id} | [Original](${a.sourceUrl}) | ${a.suggestedFilename} | ${a.width && a.height ? `${a.width} × ${a.height}` : 'not verified'} | pending / needsVerification |`,
      )
      .join('\n') +
    '\n\nPending requests: official logo originals, campus photographs, faculty portrait consent, gallery event captions/dates, student-photo consent, and written reuse authorization. Footer thumbnails labelled news are not evidence of news articles.\n',
);
console.log(
  `PASS: ${manifest.length} unique observed asset URLs registered; zero unapproved image downloads.`,
);
