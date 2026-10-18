import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const args = ['audit', '--json'];
const { output, code } = await new Promise((ok, fail) => {
  let output = '';
  const child = spawn(
    process.platform === 'win32' ? 'pnpm audit --json' : 'pnpm',
    process.platform === 'win32' ? [] : args,
    { shell: process.platform === 'win32', stdio: ['ignore', 'pipe', 'pipe'] },
  );
  child.stdout.on('data', (chunk) => (output += chunk));
  child.on('error', fail);
  child.on('exit', (code) => ok({ output, code }));
});
let report;
try {
  report = JSON.parse(output);
} catch {
  throw new Error('Security audit did not return valid data.');
}
if (report.error || ![0, 1].includes(code) || !report.metadata)
  throw new Error('Security audit service or command failed.');
const deadline = '2026-11-15T00:00:00Z',
  advisories = Object.values(report.advisories ?? {}),
  exceptions = [],
  blocked = [];
for (const advisory of advisories) {
  const acceptable =
    advisory.github_advisory_id === 'GHSA-vfj7-8cjw-p6xm' &&
    advisory.module_name === 'braces' &&
    Date.now() < Date.parse(deadline) &&
    !advisory.patched_versions &&
    advisory.findings.length > 0 &&
    advisory.findings.every(
      (f) =>
        f.dev === true &&
        f.paths.length > 0 &&
        f.paths.every(
          (path) =>
            path ===
            'apps__web>eslint-config-next>@next/eslint-plugin-next>fast-glob>micromatch>braces',
        ),
    );
  (acceptable ? exceptions : blocked).push(advisory);
}
const result = {
  checkedAt: new Date().toISOString(),
  metadata: report.metadata,
  exceptions: exceptions.map((a) => ({
    id: a.github_advisory_id,
    severity: a.severity,
    module: a.module_name,
    paths: a.findings,
    expiresAt: deadline,
    reason:
      'Development lint only, repository-owned glob patterns; no public input or runtime path. No patched version published. Remove exception immediately when a fix is available.',
  })),
  blocked,
};
const outputDirectory = resolve(
  process.env.SCOTT_DEPENDENCY_EVIDENCE_DIR ?? 'docs/evidence/phase-24',
);
await mkdir(outputDirectory, { recursive: true });
await writeFile(
  resolve(outputDirectory, 'dependency-audit.json'),
  JSON.stringify(result, null, 2) + '\n',
);
console.log(
  JSON.stringify({
    vulnerabilities: report.metadata.vulnerabilities,
    triagedExceptions: exceptions.length,
    blocked: blocked.length,
    exceptionDeadline: deadline,
  }),
);
if (blocked.length) process.exitCode = 1;
