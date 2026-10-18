import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const baseline = JSON.parse(
  await readFile('docs/evidence/engineering-02/file-hashes.json', 'utf8'),
);
const files = new Set();
for (const file of baseline.files) {
  if (hash(await readFile(file.path)) !== file.sha256) files.add(file.path);
}
async function inspect(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) await inspect(path);
    else if (
      /\.tsx?$/.test(path) &&
      /from ['"](?:@\/components\/ui\/|\.\/)(?:accordion|alert|image-wrapper|site-feedback|toast-provider)['"]/.test(
        await readFile(path, 'utf8'),
      )
    ) {
      if (!baseline.files.some((f) => f.path === path)) files.add(path);
    }
  }
}
await inspect('apps/web/src');
for (const file of [
  'apps/web/src/components/ui/accordion.tsx',
  'apps/web/src/components/ui/alert.tsx',
  'apps/web/src/components/ui/image-wrapper.tsx',
  'apps/web/src/components/ui/site-feedback.tsx',
  'apps/web/src/components/layout/site-motion.tsx',
  'apps/web/src/repositories/public-site.ts',
  'apps/web/src/repositories/directory.ts',
  'apps/web/src/app/(site)/contact/page.tsx',
  'apps/web/src/app/(articles)/news/[slug]/page.tsx',
  'apps/web/src/lib/media/optimized.ts',
  'apps/web/src/lib/media/image-loader.ts',
  'apps/web/src/app/api/media/[id]/optimized/route.ts',
  'apps/web/src/proxy.ts',
  'apps/web/scripts/verify-image-approval.ts',
  'apps/web/scripts/verify-wide-review.ts',
  'apps/web/tests/unit/image-recovery.test.tsx',
  'apps/web/tests/unit/image-proxy.test.ts',
  'apps/web/tests/unit/image-loader.test.ts',
  'apps/web/tests/unit/editor-save-race.test.tsx',
  'apps/web/tests/integration/public-shell.test.ts',
  'apps/web/tests/integration/optimized-media.test.ts',
  'apps/web/tests/integration/home-profiles.test.ts',
  'apps/web/tests/integration/admission-workflows.test.ts',
  'apps/web/tests/media-e2e/article-gallery.spec.ts',
  'scripts/benchmark-performance.mjs',
  'scripts/compare-performance.mjs',
  'scripts/record-master-03-files.mjs',
  'docs/MASTER_PROMPT_03_VALIDATION.md',
])
  files.add(file);
const hashes = [];
for (const path of [...files].sort()) {
  const bytes = await readFile(path);
  hashes.push({ path, bytes: bytes.length, sha256: hash(bytes) });
}
await writeFile(
  'docs/evidence/master-03/file-hashes.json',
  JSON.stringify({ generatedAt: new Date().toISOString(), files: hashes }, null, 2) + '\n',
);
await writeFile(
  'docs/MASTER_PROMPT_03_FILES.md',
  [
    '# Master Prompt 03 — maintenance files',
    '',
    'Changed prior maintenance files are compared against the retained Master Prompt02 SHA-256 inventory. Focused-module imports and newly authored source/tests/scripts are included explicitly. This checkout began with untracked project files; this is a maintained inventory, not an invented Git diff.',
    '',
    ...hashes.map((file) => `- [${file.path}](../${file.path})`),
    '',
    'This generated inventory and docs/evidence/master-03/ are additional evidence. Next also refreshes next-env.d.ts and the tsconfig generated-type includes for isolated output. Original media bytes, database model schemas, private environment files and ordinary records were not edited. Prior evidence is retained.',
    '',
  ].join('\n'),
);
console.log(JSON.stringify({ files: hashes.length }));
