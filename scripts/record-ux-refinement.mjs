import { readFile, writeFile, readdir, mkdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const files = [
  'apps/web/src/app/layout.tsx',
  'apps/web/src/app/globals.css',
  'apps/web/src/app/refinements.css',
  ...[
    'page',
    'academics/page',
    'news/page',
    'gallery/page',
    'faq/page',
    'contact/page',
    'admissions/page',
  ].map((path) => `apps/web/src/app/(site)/${path}.tsx`),
  ...['header', 'site-motion', 'route-scroll'].map(
    (path) => `apps/web/src/components/layout/${path}.tsx`,
  ),
  ...['reactive-collection', 'campus-carousel', 'public-directory', 'news-story'].map(
    (path) => `apps/web/src/components/sections/${path}.tsx`,
  ),
  'apps/web/src/components/ui/image-wrapper.tsx',
  'apps/web/src/lib/content/gallery.ts',
  ...['news', 'gallery', 'public-site', 'sitemap'].map(
    (path) => `apps/web/src/repositories/${path}.ts`,
  ),
  'apps/web/tests/unit/reactive-collection.test.tsx',
  'apps/web/tests/integration/article-gallery.test.ts',
  'apps/web/tests/integration/news-about.test.ts',
  'apps/web/tests/ux-e2e/refinement.spec.ts',
  'apps/web/playwright.ux.config.ts',
  'apps/web/scripts/audit-ux-boundaries.ts',
  'apps/web/tests/redesign-e2e/interactions.spec.ts',
  'apps/web/tests/contact-programs-e2e/contact-programs.spec.ts',
  'apps/web/tests/directory-e2e/directory.spec.ts',
  'apps/web/tests/website-e2e/faq.spec.ts',
  'apps/web/tests/news-e2e/news-about.spec.ts',
  'apps/web/tests/faculty-review-e2e/faculty.spec.ts',
  'apps/web/tests/media-e2e/article-gallery.spec.ts',
  'apps/web/tests/source-recheck-e2e/recheck.spec.ts',
  'apps/web/tests/program-admissions-e2e/program-admissions.spec.ts',
  ...[
    'audit-ux-refinement',
    'benchmark-ux-refinement',
    'compare-ux-refinement',
    'verify-ux-refinement',
    'record-ux-refinement',
  ].map((path) => `scripts/${path}.mjs`),
  'docs/UX_REFINEMENT_VALIDATION.md',
  'docs/DESIGN_SYSTEM.md',
  'docs/DECISIONS.md',
  'MEMORY.md',
  'CONTINUATION_RULES.md',
  'MASTER_CHAT_HANDOFF.md',
  'START_NEXT_CHAT.md',
  'PROJECT_BRIEF.md',
  'AGENTS.md',
  'README.md',
];
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const records = [];
for (const path of files.sort()) {
  const bytes = await readFile(path);
  records.push({ path, bytes: bytes.length, sha256: hash(bytes) });
}
const root = 'docs/evidence/ux-refinement';
await mkdir(root, { recursive: true });
await writeFile(
  `${root}/file-hashes.json`,
  JSON.stringify({ recordedAt: new Date().toISOString(), files: records }, null, 2) + '\n',
);
await writeFile(
  'docs/UX_REFINEMENT_FILES.md',
  [
    '# Public UX refinement — exact source inventory',
    '',
    '17 October2026. This checkout began with the application untracked; this inventory records the files edited or created for this maintenance request, not an invented Git diff. Original evidence, private environments, database schemas, dependencies/lockfile and approved media bytes were not edited. Generated Next types/cache and ignored local validation logs are separate.',
    '',
    ...records.map((file) => `- [${file.path}](../${file.path})`),
    '',
    'This inventory and docs/evidence/ux-refinement/ are additional generated evidence.',
    '',
  ].join('\n'),
);
const images = [];
async function inspect(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) await inspect(path);
    else if (/\.(png|jpg|webp)$/.test(path)) {
      const bytes = await readFile(path);
      const metadata = await stat(path);
      images.push({
        path,
        scope: path.includes('/workflows/')
          ? 'isolated synthetic development workflow'
          : 'ordinary approved content; local production review',
        bytes: bytes.length,
        sha256: hash(bytes),
        capturedAt: metadata.mtime.toISOString(),
        ...(/\.png$/.test(path)
          ? { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
          : {}),
      });
    }
  }
}
await inspect(root);
await writeFile(
  `${root}/SCREENSHOTS.md`,
  [
    '# UX refinement screenshot evidence',
    '',
    '17 October 2026. Authored Playwright captures. Before: retained Master Prompt03 production build. After-complete: final production UI refinement build; other after-* folders retain intermediate same-request captures. Ordinary captures use retained approved college content. Workflow captures use isolated development servers and labelled synthetic records; they do not establish real institutional facts, people or approvals. Widths 390/768/1440px, viewport height 960px for comparisons. Additional three-browser full-page/five-width captures are under matrix/after; their unchanged layout predates the last client request/control synchronization fixes, verified by the final 33 UX cases. No real contact form was submitted. Comparison captures do not force distant lazy images to load; the matrix separately scrolls each image and verifies bytes before full-page captures. Failed attempts remain labelled separately.',
    '',
    ...images.map(
      (item) =>
        `- [${item.path.slice(root.length + 1)}](./${item.path.slice(root.length + 1)}) — ${item.scope}; ${item.width ?? '?'}×${item.height ?? '?'}, ${item.bytes} bytes, ${item.capturedAt}; SHA-256 ${item.sha256}`,
    ),
    '',
  ].join('\n'),
);
console.log(JSON.stringify({ sourceFiles: records.length, screenshots: images.length }));
