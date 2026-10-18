import { createRequire } from 'node:module';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, relative } from 'node:path';
const require = createRequire(resolve('apps/web/package.json'));
const sharp = createRequire(require.resolve('next/package.json'))('sharp');
const root = resolve(process.env.SCOTT_EVIDENCE_ROOT ?? 'docs/evidence/engineering-02'),
  files = [];
async function walk(path) {
  for (const item of await readdir(path, { withFileTypes: true })) {
    if (item.name === 'attempts') continue;
    const full = resolve(path, item.name);
    if (item.isDirectory()) await walk(full);
    else if (
      item.name.endsWith('.png') &&
      !item.name.endsWith('-overview.png') &&
      item.name !== 'confirmation-preview.png'
    ) {
      const bytes = await readFile(full),
        info = await sharp(bytes).metadata();
      files.push({
        path: relative(root, full).replaceAll('\\', '/'),
        width: info.width,
        height: info.height,
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      });
    }
  }
}
await walk(root);
const confirmation = files.find((f) => f.path.endsWith('/unsaved-confirmation-390.png'));
if (confirmation)
  await sharp(resolve(root, confirmation.path))
    .extract({
      left: 0,
      top: 0,
      width: confirmation.width,
      height: Math.min(900, confirmation.height),
    })
    .png()
    .toFile(resolve(root, 'confirmation-preview.png'));
const capturePrefix = files.some((f) => f.path.startsWith('public/after/'))
  ? 'public/after'
  : 'after';
const desktop = files.filter(
  (f) => f.path.startsWith(`${capturePrefix}/chromium-`) && f.path.endsWith('-1440.png'),
);
const tiles = [];
for (let i = 0; i < desktop.length; i++) {
  const f = desktop[i],
    label =
      f.path
        .replace(`${capturePrefix}/chromium-`, '')
        .replace('-1440.png', '')
        .replaceAll('_', '/') || '/';
  tiles.push({
    input: await sharp(resolve(root, f.path))
      .extract({ left: 0, top: 0, width: f.width, height: Math.min(900, f.height) })
      .resize(360, 225, { fit: 'cover', position: 'top' })
      .png()
      .toBuffer(),
    left: (i % 4) * 360,
    top: Math.floor(i / 4) * 257,
  });
  tiles.push({
    input: Buffer.from(
      `<svg width="360" height="32"><rect width="360" height="32" fill="#faf8f3"/><text x="12" y="22" font-family="Arial" font-size="13" fill="#15364a">${label}</text></svg>`,
    ),
    left: (i % 4) * 360,
    top: Math.floor(i / 4) * 257 + 225,
  });
}
if (tiles.length)
  await sharp({
    create: {
      width: 1440,
      height: Math.ceil(desktop.length / 4) * 257,
      channels: 3,
      background: '#d3dcdc',
    },
  })
    .composite(tiles)
    .png()
    .toFile(resolve(root, 'public-overview.png'));
await writeFile(
  resolve(root, 'screenshot-index.json'),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      provenance:
        'Actual local Playwright captures. Attempts excluded; public overview crops only the first 900 pixels. All original full-page PNGs retained.',
      screenshots: files,
    },
    null,
    2,
  ) + '\n',
);
await writeFile(
  resolve(root, 'SCREENSHOTS.md'),
  [
    `# ${process.env.SCOTT_EVIDENCE_TITLE ?? 'Master Prompt 02'} — actual screenshots and reports`,
    '',
    'The public overview is a cropped contact sheet for review; original full-page files and dimensions/hashes remain in screenshot-index.json. Text enlargement is 200% root text; narrow 320px reflow is also tested. All institutional content in ordinary captures retains existing approvals. Workflow captures use isolated synthetic fixtures.',
    '',
    capturePrefix === 'after'
      ? '[Public overview](public-overview.png) · [Final production matrix](final-production-matrix-results.json) · [Engineering interactions](interaction-results.json) · [HTTPS quality](quality/quality-results.json) · [Workflow summary](workflows/summary.json)'
      : '[Public overview](public-overview.png) · [Final production matrix](public/final-results.json) · [Engineering interactions](engineering/interaction-results.json) · [HTTPS quality](quality/quality-results.json) · [Workflow summary](workflows/summary.json) · [Performance comparison](performance/comparison.json)',
    '',
    '| Route | Desktop | Mobile390 |',
    '| --- | --- | --- |',
    ...desktop.map(
      (f) =>
        `| ${f.path.replace(`${capturePrefix}/chromium-`, '').replace('-1440.png', '').replaceAll('_', '/')} | [1440px](${f.path}) | [390px](${f.path.replace('-1440.png', '-390.png')}) |`,
    ),
    '',
    '## Interaction and recovery views',
    '',
    ...files
      .filter((f) => /confirmation|validation|text200|offline|outage|recovered/.test(f.path))
      .map((f) => `- [${f.path}](${f.path})`),
    '',
    'Production pending-policy screenshots are in private-production/. Article/job/editor/secure follow-up fixture captures are under workflows/ and quality/. These are test data, not additional institutional publication approval.',
    '',
  ].join('\n'),
);
console.log(JSON.stringify({ screenshots: files.length, publicRoutes: desktop.length }));
