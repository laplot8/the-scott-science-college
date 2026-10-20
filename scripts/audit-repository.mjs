import { execFileSync } from 'node:child_process';
import { readFile, readdir, stat, mkdir, copyFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';

const files = [
  ...new Set(
    execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
      encoding: 'utf8',
    })
      .split('\0')
      .filter(Boolean),
  ),
].sort();
const failures = [];
const proposed = new Set(files);
for (const root of [
  'apps/web/src',
  'apps/web/scripts',
  'apps/web/tests',
  'apps/erp/src',
  'apps/erp/scripts',
  'apps/erp/tests',
  'scripts',
]) {
  for (const entry of await readdir(root, { recursive: true })) {
    const path = `${root}/${entry.replaceAll('\\', '/')}`;
    if ((await stat(path)).isFile() && !proposed.has(path))
      failures.push({ path, reason: 'source-file-excluded' });
  }
}
// This fail-closed legacy endpoint is source, never a runtime uploads directory.
if (!proposed.has('apps/web/src/app/api/uploads/route.ts'))
  failures.push({
    path: 'apps/web/src/app/api/uploads/route.ts',
    reason: 'required-source-missing',
  });
const manifest = [];
const snapshot = process.argv.includes('--snapshot')
  ? resolve('.local/repository-safety', `snapshot-${Date.now()}`)
  : null;
for (const path of files) {
  const normalized = path.replaceAll('\\', '/');
  if (
    /(^|\/)(node_modules|\.local|\.next[^/]*|coverage|test-results|playwright-report)(\/|$)/.test(
      normalized,
    ) ||
    /^(?:apps\/web\/)?(?:exports|private-uploads)\//.test(normalized) ||
    /^apps\/(?:web|erp)\/public\/(?:uploads|media\/uploads)\//.test(normalized) ||
    /^docs\/evidence\//.test(normalized) ||
    /^content\/imports\//.test(normalized) ||
    (/(^|\/)\.env(?:\..*)?$/.test(normalized) && !/\.env(?:\.test)?\.example$/.test(normalized)) ||
    /\.(?:pem|key|p12|pfx|db|sqlite|dump|archive|zip|tgz|bak|log|tmp)$/.test(normalized)
  )
    failures.push({ path, reason: 'forbidden-file' });
  const info = await stat(path);
  if (!info.isFile()) {
    failures.push({ path, reason: 'nonregular-file' });
    continue;
  }
  if (info.size > 10 * 1024 * 1024) failures.push({ path, reason: 'oversized-file' });
  const bytes = await readFile(path);
  const text = bytes.includes(0) ? '' : bytes.toString('utf8');
  // Exact nonfunctional credentials in rejection tests; no blanket test-file exclusion.
  const syntheticPrefix = ['https://', 'user', ':', 'secret', '@'].join('');
  const credentialText =
    normalized === 'apps/web/tests/unit/article-gallery-contracts.test.ts'
      ? text.replaceAll(`${syntheticPrefix}external.test`, '')
      : normalized === 'apps/web/tests/unit/source-migration.test.ts'
        ? text.replaceAll(`${syntheticPrefix}scott.edu.pk/a`, '')
        : text;
  if (/(?:mongodb(?:\+srv)?:\/\/|https?:\/\/)[^\s/@]+:[^\s/@]+@/.test(credentialText))
    failures.push({ path, reason: 'credential-in-url' });
  if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(text))
    failures.push({ path, reason: 'private-key' });
  manifest.push({
    path,
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  });
  if (snapshot) {
    const target = resolve(snapshot, path);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(path, target);
  }
}
await mkdir('.local/repository-safety', { recursive: true });
await writeFile(
  '.local/repository-safety/proposed-files.json',
  JSON.stringify({ files: manifest, failures, snapshot }, null, 2) + '\n',
);
if (failures.length) {
  console.error(JSON.stringify({ failures }));
  process.exitCode = 1;
} else {
  console.log(
    JSON.stringify({
      reviewedFiles: manifest.length,
      bytes: manifest.reduce((sum, item) => sum + item.bytes, 0),
      failures: 0,
      snapshot,
    }),
  );
}
