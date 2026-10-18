import { createRequire } from 'node:module';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, relative } from 'node:path';
const require = createRequire(resolve('apps/web/package.json'));
const sharp = createRequire(require.resolve('next/package.json'))('sharp');
const root = resolve('docs/evidence/redesign');
const files = [];
async function walk(path) {
  for (const item of await readdir(path, { withFileTypes: true })) {
    const full = resolve(path, item.name);
    if (item.isDirectory()) await walk(full);
    else if (
      item.name.endsWith('.png') &&
      /^(before|after|workflows)\//.test(relative(root, full).replaceAll('\\', '/'))
    ) {
      const bytes = await readFile(full);
      const size = await sharp(bytes).metadata();
      files.push({
        path: relative(root, full).replaceAll('\\', '/'),
        width: size.width,
        height: size.height,
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      });
    }
  }
}
await walk(root);
const routeName = (path) =>
  path.replace('chromium-', '').replace('-1440.png', '').replaceAll('_', '/') || '/';
for (const stage of ['before', 'after']) {
  const screens = files.filter(
    (f) => f.path.startsWith(`${stage}/chromium-`) && f.path.endsWith('-1440.png'),
  );
  const tiles = [];
  for (let i = 0; i < screens.length; i++) {
    const screen = screens[i];
    const thumb = await sharp(resolve(root, screen.path))
      .extract({ left: 0, top: 0, width: screen.width, height: Math.min(900, screen.height) })
      .resize(360, 225, { fit: 'cover', position: 'top' })
      .png()
      .toBuffer();
    const label = Buffer.from(
      `<svg width="360" height="32"><rect width="360" height="32" fill="#faf8f3"/><text x="12" y="22" font-family="Arial" font-size="13" fill="#15364a">${routeName(screen.path.split('/').at(-1))}</text></svg>`,
    );
    tiles.push({ input: thumb, left: (i % 4) * 360, top: Math.floor(i / 4) * 257 });
    tiles.push({ input: label, left: (i % 4) * 360, top: Math.floor(i / 4) * 257 + 225 });
  }
  if (tiles.length)
    await sharp({
      create: {
        width: 1440,
        height: Math.ceil(screens.length / 4) * 257,
        channels: 3,
        background: '#d3dcdc',
      },
    })
      .composite(tiles)
      .png()
      .toFile(resolve(root, `${stage}-overview.png`));
}
await writeFile(
  resolve(root, 'screenshot-index.json'),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      provenance:
        'Actual local Playwright screenshots. Before: original code. After: redesigned code. Overviews crop only for visual review; full PNGs preserve complete pages.',
      screenshots: files,
    },
    null,
    2,
  ) + '\n',
);
const routes = files.filter(
  (f) => f.path.startsWith('after/chromium-') && f.path.endsWith('-1440.png'),
);
const index = [
  '# Redesign screenshot comparison',
  '',
  'Actual local captures, 16 October 2026 (Asia/Karachi). Full-page PNGs include all content; contact sheets show the first 900 pixels only. Baseline has 22 destinations (including two 404 states); final adds the actual fourth album, `/gallery/scott-welcome`.',
  '',
  '| Route | Before desktop | After desktop | After mobile |',
  '| --- | --- | --- | --- |',
];
for (const f of routes) {
  const name = f.path.split('/').at(-1);
  const before = files.some((x) => x.path === `before/${name}`);
  index.push(
    `| ${routeName(name)} | ${before ? `[Before](before/${name})` : 'Not captured'} | [After](${f.path}) | [390px](${f.path.replace('-1440.png', '-390.png')}) |`,
  );
}
await writeFile(resolve(root, 'SCREENSHOTS.md'), index.join('\n') + '\n');
console.log(JSON.stringify({ screenshotCount: files.length, routes: routes.length }));
