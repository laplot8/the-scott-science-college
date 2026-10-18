import { readdir, readFile, stat, mkdir, writeFile } from 'node:fs/promises';
import { resolve, relative, extname } from 'node:path';
import { createHash } from 'node:crypto';
const root = resolve('.'),
  evidence = resolve('docs/evidence/phase-23-25');
const started = Date.parse(
  JSON.parse(await readFile('.local/phase23-start.json', 'utf8')).startedAt,
);
const slash = (path) => path.replaceAll('\\', '/');
async function walk(path, screenshots = false) {
  const files = [];
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const full = resolve(path, entry.name);
    if (entry.isDirectory()) {
      if (
        [
          'node_modules',
          '.git',
          '.local',
          '.agents',
          '.codex',
          '.pnpm-store',
          'release',
          'test-results',
          'playwright-report',
          'coverage',
          '__pycache__',
        ].includes(entry.name) ||
        entry.name.startsWith('.next')
      )
        continue;
      if (!screenshots && slash(relative(root, full)) === 'docs/evidence') continue;
      files.push(...(await walk(full, screenshots)));
    } else if (!entry.name.startsWith('.env') || entry.name === '.env.example') files.push(full);
  }
  return files;
}
await mkdir(evidence, { recursive: true });
const authored = [],
  generated = [];
for (const path of await walk(root)) {
  const file = slash(relative(root, path));
  if (
    ['docs/PHASE_23_25_FILES.md'].includes(file) ||
    (await stat(path)).mtimeMs < started ||
    /(?:tsbuildinfo|pnpm-lock\.yaml)$/.test(path) ||
    ![
      '.ts',
      '.tsx',
      '.mjs',
      '.py',
      '.md',
      '.css',
      '.json',
      '.yml',
      '.yaml',
      '.example',
      '.svg',
      '',
    ].includes(extname(path))
  )
    continue;
  const entry = {
    file,
    sha256: createHash('sha256')
      .update(await readFile(path))
      .digest('hex'),
  };
  (path.endsWith('next-env.d.ts') ? generated : authored).push(entry);
}
authored.sort((a, b) => a.file.localeCompare(b.file));
const captures = [];
for (const folder of ['phase-23', 'phase-24', 'phase-25'])
  for (const path of await walk(resolve('docs/evidence', folder), true)) {
    if (extname(path) !== '.png') continue;
    const bytes = await readFile(path);
    captures.push({
      file: slash(relative(root, path)),
      width: bytes.readUInt32BE(16),
      height: bytes.readUInt32BE(20),
      bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      capturedAt: (await stat(path)).mtime.toISOString(),
      method: 'Playwright full-page PNG',
      provenance:
        'Local synthetic isolated data or truthful empty/pending state; no institutional approval or real PII',
    });
  }
captures.sort((a, b) => a.file.localeCompare(b.file));
await writeFile(
  resolve(evidence, 'files.json'),
  JSON.stringify(
    {
      checkedAt: new Date().toISOString(),
      startedAt: new Date(started).toISOString(),
      authoredFiles: authored,
      generatedFiles: generated,
    },
    null,
    2,
  ) + '\n',
);
await writeFile(
  resolve(evidence, 'captures.json'),
  JSON.stringify({ checkedAt: new Date().toISOString(), captures }, null, 2) + '\n',
);
await writeFile(
  'docs/PHASE_23_25_FILES.md',
  `# Prompts 23–25 exact file inventory\n\nThe workspace has no tracked baseline. This inventory records authored/configuration/document files changed since the saved batch start and current SHA-256 hashes in [files.json](evidence/phase-23-25/files.json). Runtime files, environments/secrets, databases, compiler caches and evidence bytes are excluded from the authored list. This inventory and the screenshot index/JSON are generated additionally.\n\n## Authored files (${authored.length})\n\n${authored.map((v) => `- [${v.file}](<${slash(resolve(root, v.file))}>)`).join('\n')}\n\n## Generated Next reference\n\n${generated.map((v) => `- ${v.file}`).join('\n') || 'None changed.'}\n\n## Evidence\n\n[Full screenshot index](evidence/PHASE_23_25_SCREENSHOTS.md), [capture dimensions and hashes](evidence/phase-23-25/captures.json), [data audit](evidence/phase-23-25/data-audit.json), [production checks](evidence/phase-24/production/production-results.json) and [service cleanup](evidence/phase-23-25/service-cleanup.json). Historical screenshot folders were not refreshed by these regressions.\n`,
);
await writeFile(
  'docs/evidence/PHASE_23_25_SCREENSHOTS.md',
  `# Prompts 23–25 screenshot index\n\n${captures.length} actual full-page PNGs: all public/detail routes, responsive authenticated studio desks, gallery/lightbox, 404/error, service outage/recovery and full workflow regressions. Responsive sets cover 360/390/768/1024/1440 pixels. Values and people in populated views are synthetic in isolated local databases; production pending/empty views are intentional. Browser automation proves the captured behavior, not a complete manual WCAG or performance certification. Existing source-site/native historical captures remain unchanged.\n\n[Dimensions, hashes, timestamps and provenance](phase-23-25/captures.json).\n\n${captures.map((v) => `- [${v.file.replace('docs/evidence/', '')}](<${slash(resolve(root, v.file))}>) — ${v.width} × ${v.height}`).join('\n')}\n`,
);
console.log(
  JSON.stringify({
    authoredFiles: authored.length,
    generatedFiles: generated.length,
    screenshots: captures.length,
  }),
);
