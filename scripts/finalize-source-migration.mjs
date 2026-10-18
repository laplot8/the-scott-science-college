import { readFile, writeFile, readdir, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname, relative, isAbsolute } from 'node:path';
const root = resolve('.'),
  output = resolve('docs/evidence/source-migration');
const files = [
  '.github/workflows/ci.yml',
  'README.md',
  'MEMORY.md',
  'MASTER_CHAT_HANDOFF.md',
  'CONTINUATION_RULES.md',
  'apps/web/.env.example',
  'apps/web/next.config.ts',
  'apps/web/playwright.source-migration.config.ts',
  'apps/web/scripts/import-official-site.ts',
  'apps/web/scripts/audit-migrated-content.ts',
  'apps/web/scripts/polish-migrated-copy.ts',
  'apps/web/scripts/start-production.mjs',
  'apps/web/src/lib/content/contracts.ts',
  'apps/web/src/lib/content/source-migration.ts',
  'apps/web/src/lib/env.ts',
  'apps/web/src/lib/media/storage.ts',
  'apps/web/src/repositories/media.ts',
  'apps/web/src/repositories/public-site.ts',
  'apps/web/src/components/layout/college-brand.tsx',
  'apps/web/src/components/layout/header.tsx',
  'apps/web/src/components/layout/footer.tsx',
  'apps/web/src/components/sections/settings-desk.tsx',
  'apps/web/src/components/ui/interactive.tsx',
  'apps/web/src/app/layout.tsx',
  'apps/web/src/app/(site)/page.tsx',
  'apps/web/src/app/globals.css',
  'apps/web/tests/unit/source-migration.test.ts',
  'apps/web/tests/integration/article-gallery.test.ts',
  'apps/web/tests/source-migration-e2e/migration.spec.ts',
  'apps/web/tests/source-migration-e2e/production.spec.ts',
  'content/source-manifest.json',
  'content/migration/owner-authorization.json',
  'content/migration/catalogue.json',
  'content/migration/assets.json',
  'scripts/restore-source-media.mjs',
  'scripts/check-standalone-image-runtime.mjs',
  'scripts/run-lighthouse.mjs',
  'scripts/finalize-source-migration.mjs',
  'docs/DECISIONS.md',
  'docs/LOCAL_OPERATIONS.md',
  'docs/NEEDS_COLLEGE_CONFIRMATION.md',
  'docs/SOURCE_WEBSITE_IMPLEMENTATION_REPORT.md',
  'docs/SOURCE_MIGRATION_VALIDATION.md',
  'docs/RELEASE_CANDIDATE.md',
  'docs/DEPLOYMENT_READINESS.md',
  'docs/SEO_AUDIT.md',
  'docs/PERFORMANCE_REPORT.md',
  'docs/ACCESSIBILITY_REPORT.md',
  'docs/SECURITY_CHECKLIST.md',
];
const entries = [];
for (const file of files) {
  const bytes = await readFile(file);
  entries.push({
    file,
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  });
}
const screenshots = [];
for (const file of await readdir(output)) {
  if (!file.endsWith('.png')) continue;
  const bytes = await readFile(resolve(output, file));
  screenshots.push({
    file: 'docs/evidence/source-migration/' + file,
    bytes: bytes.length,
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
    sha256: createHash('sha256').update(bytes).digest('hex'),
    mode:
      file.startsWith('production-') || file === 'home-preview.png'
        ? 'standalone-production4200'
        : 'real-content-local3000',
  });
}
const readJson = async (file) => JSON.parse((await readFile(file, 'utf8')).replace(/^\uFEFF/, ''));
const tests = await readJson(resolve(output, 'unit-integration-results.json')),
  browser = await readJson(resolve(output, 'browser-results.json')),
  production = await readJson(resolve(output, 'production-browser-results.json')),
  native = await readJson(resolve(output, 'standalone-image-runtime.json'));
if (
  !tests.success ||
  tests.numPassedTests !== 103 ||
  browser.stats.expected !== 6 ||
  browser.stats.unexpected !== 0 ||
  production.stats.expected !== 1 ||
  production.stats.unexpected !== 0 ||
  !native.nativeRuntimeWorks
)
  throw Error('Final recorded checks are incomplete');
let links = 0;
const missing = [];
for (const file of [
  'docs/SOURCE_WEBSITE_IMPLEMENTATION_REPORT.md',
  'docs/SOURCE_MIGRATION_VALIDATION.md',
])
  for (const m of (await readFile(file, 'utf8')).matchAll(
    /\[[^\]]*\]\((?:<([^>]+)>|([^\s)]+))\)/g,
  )) {
    let t = m[1] || m[2];
    if (/^(https?:|mailto:|tel:|#)/.test(t)) continue;
    t = decodeURI(t.split('#')[0]);
    if (!t) continue;
    links++;
    try {
      await access(isAbsolute(t) ? t : resolve(dirname(file), t));
    } catch {
      if (!t.endsWith('inventory.json')) missing.push({ file, target: t });
    }
  }
if (missing.length) throw Error('Missing report links: ' + JSON.stringify(missing));
const media = await readJson('content/migration/assets.json');
for (const asset of media.assets) {
  const bytes = await readFile(resolve('apps/web/.local/media', asset.filename));
  if (createHash('sha256').update(bytes).digest('hex') !== asset.sha256)
    throw Error('Retained media mismatch');
}
await writeFile(
  'docs/SOURCE_MIGRATION_FILES.md',
  `# Source migration — exact files\n\n${entries.length} authored/configuration/document paths changed in this maintenance. The workspace has no tracked baseline, so this is an explicit implementation inventory. Current hashes and${screenshots.length} screenshot dimensions/hashes are in [inventory.json](evidence/source-migration/inventory.json). This generated index and JSON are additional artifacts. Private configuration/data, native binaries, compiler caches and original source snapshots remain excluded.\n\n${entries.map((e) => `- [${e.file}](<${relative(resolve('docs'), resolve(e.file)).replaceAll('\\', '/')}>)`).join('\n')}\n`,
);
const result = {
  checkedAt: new Date().toISOString(),
  changedFiles: entries,
  screenshots,
  mediaFilesVerified: media.assets.length,
  unitIntegrationPassed: 103,
  browserPassed: 6,
  additionalProductionPassed: 1,
  localReportLinksChecked: links,
  missingLinks: missing,
  privateDataIncluded: false,
};
await writeFile(resolve(output, 'inventory.json'), JSON.stringify(result, null, 2) + '\n');
console.log(
  JSON.stringify({
    changedFiles: entries.length,
    screenshots: screenshots.length,
    mediaFilesVerified: media.assets.length,
    unitIntegrationPassed: 103,
    browserPassed: 7,
    localReportLinksChecked: links,
    missingLinks: 0,
  }),
);
