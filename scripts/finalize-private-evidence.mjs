import { readdir, readFile, stat, mkdir, writeFile } from 'node:fs/promises';
import { resolve, relative, extname } from 'node:path';
import { createHash } from 'node:crypto';
const root = resolve('.'),
  evidence = resolve('docs/evidence/phase-17-18');
const started =
  (await stat(resolve('apps/web/src/lib/private-submissions/contracts.ts'))).birthtimeMs - 2000;
const slash = (path) => path.replaceAll('\\', '/');
async function walk(path) {
  const result = [];
  for (const entry of await readdir(path, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (
        ['node_modules', '.git', '.local', '.agents', '.codex'].includes(entry.name) ||
        entry.name.startsWith('.next')
      )
        continue;
      if (slash(relative(root, resolve(path, entry.name))) === 'docs/evidence') continue;
      result.push(...(await walk(resolve(path, entry.name))));
    } else if (!entry.name.startsWith('.env') || entry.name === '.env.example')
      result.push(resolve(path, entry.name));
  }
  return result;
}
await mkdir(evidence, { recursive: true });
const authored = [],
  generated = [];
for (const path of await walk(root)) {
  if (slash(relative(root, path)) === 'docs/PHASE_17_18_FILES.md') continue;
  if (
    (await stat(path)).mtimeMs < started ||
    /(?:tsbuildinfo|pnpm-lock\.yaml)$/.test(path) ||
    !['.ts', '.tsx', '.mjs', '.md', '.css', '.example'].includes(extname(path))
  )
    continue;
  const entry = {
    file: slash(relative(root, path)),
    sha256: createHash('sha256')
      .update(await readFile(path))
      .digest('hex'),
  };
  (path.endsWith('next-env.d.ts') ? generated : authored).push(entry);
}
authored.sort((a, b) => a.file.localeCompare(b.file));
async function imageFiles(path) {
  const files = [];
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const full = resolve(path, entry.name);
    if (entry.isDirectory()) files.push(...(await imageFiles(full)));
    else if (entry.name.endsWith('.png')) files.push(full);
  }
  return files;
}
const captures = [];
for (const folder of ['phase-17', 'phase-18', 'phase-17-18'])
  for (const path of await imageFiles(resolve('docs/evidence', folder))) {
    const bytes = await readFile(path);
    captures.push({
      file: slash(relative(root, path)),
      width: bytes.readUInt32BE(16),
      height: bytes.readUInt32BE(20),
      bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      capturedAt: (await stat(path)).mtime.toISOString(),
      method: 'Playwright full-page PNG',
      provenance: 'Synthetic local fixture in retained isolated database; no real college approval',
    });
  }
const refreshedHistoricalPngs = [];
for (const path of await imageFiles(resolve('docs/evidence/phase-15-16')))
  if ((await stat(path)).mtimeMs >= started)
    refreshedHistoricalPngs.push(slash(relative(root, path)));
const inventory = {
  checkedAt: new Date().toISOString(),
  authoredFiles: authored,
  generatedFiles: generated,
  refreshedHistoricalPngs,
};
await writeFile(resolve(evidence, 'files.json'), JSON.stringify(inventory, null, 2) + '\n');
await writeFile(
  resolve(evidence, 'captures.json'),
  JSON.stringify({ capturedAt: new Date().toISOString(), captures }, null, 2) + '\n',
);
const links = captures
  .map(
    (v) =>
      `- [${v.file.replace('docs/evidence/', '')}](<${slash(resolve(root, v.file))}>) — ${v.width} × ${v.height}`,
  )
  .join('\n');
await writeFile(
  resolve('docs/evidence/PHASE_17_18_SCREENSHOTS.md'),
  `# Prompt 17/18 screenshot index\n\n${captures.length} full-page Playwright PNGs. Populated views use labelled synthetic fixtures in isolated databases. No photo/content approval or external delivery is implied. Dimensions, hashes and timestamps: [captures.json](phase-17-18/captures.json).\n\n${links}\n\n## Refreshed historical bitmap files\n\nThe first directory regression wrote to its former output path and refreshed ${refreshedHistoricalPngs.length} automated phase-15-16 PNGs. Those bytes are later regression evidence; the old capture JSON describes the original files. Native legacy/ordinary JPEGs and textual historical results were not changed. Future directory evidence now writes to a new phase-17 regression path.\n\n${refreshedHistoricalPngs.map((path) => `- [${path.split('/').at(-1)}](<${slash(resolve(root, path))}>)`).join('\n')}\n`,
);
await writeFile(
  resolve('docs/PHASE_17_18_FILES.md'),
  `# Prompt 17/18 exact file inventory\n\nDated current file hashes and generated/reference separation are in [files.json](evidence/phase-17-18/files.json). This workspace has no tracked baseline; authored files were recorded against the implementation start timestamp and reviewed against tool edits. The screenshot index, this inventory and evidence JSON are generated additionally; local secrets, runtime databases and compiler caches are excluded.\n\n## Authored files (${authored.length})\n\n${authored.map((v) => `- [${v.file}](<${slash(resolve(root, v.file))}>)`).join('\n')}\n\n## Generated Next reference\n\n${generated.map((v) => `- ${v.file}`).join('\n')}\n\n## Evidence\n\nSee [screenshot index](evidence/PHASE_17_18_SCREENSHOTS.md), [captures.json](evidence/phase-17-18/captures.json), [production checks](evidence/phase-17-18/production-results.json), [data audit](evidence/phase-17-18/data-audit.json) and [service cleanup](evidence/phase-17-18/service-cleanup.json). Runtime fixtures and Mailpit data are retained privately.\n`,
);
console.log(
  JSON.stringify({
    authoredFiles: authored.length,
    generatedFiles: generated.length,
    screenshots: captures.length,
    refreshedHistoricalPngs: refreshedHistoricalPngs.length,
  }),
);
