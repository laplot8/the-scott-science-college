import { spawn } from 'node:child_process';
import { mkdir, open, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const output = resolve(process.env.SCOTT_WORKFLOW_OUTPUT ?? 'docs/evidence/redesign/workflows');
await mkdir(output, { recursive: true });
const allKinds = [
  'website',
  'news',
  'media',
  'contact',
  'admissions',
  'intake',
  'directory',
  'private',
];
const kinds = process.env.SCOTT_REDESIGN_WORKFLOWS?.split(',') ?? allKinds;
if (kinds.some((kind) => !allKinds.includes(kind))) throw new Error('Unknown regression workflow.');
let results = process.env.SCOTT_REDESIGN_WORKFLOWS
  ? await readFile(resolve(output, 'summary.json'), 'utf8')
      .then(JSON.parse)
      .catch(() => [])
  : [];
for (const kind of kinds) {
  console.log(`Starting isolated ${kind} regression`);
  const log = await open(resolve(output, `${kind}.log`), 'w');
  const code = await new Promise((done, fail) => {
    const child = spawn(
      process.execPath,
      [
        'node_modules/@playwright/test/cli.js',
        'test',
        '--config',
        'playwright.redesign-workflows.config.ts',
      ],
      {
        cwd: resolve('apps/web'),
        env: {
          ...process.env,
          SCOTT_REDESIGN_WORKFLOW: kind,
          SCOTT_WORKFLOW_EVIDENCE_DIR: output.replaceAll('\\', '/'),
        },
        stdio: ['ignore', log.fd, log.fd],
      },
    );
    child.on('error', fail);
    child.on('exit', done);
  });
  await log.close();
  const report = JSON.parse(await readFile(resolve(output, `${kind}-results.json`), 'utf8'));
  const result = { kind, exitCode: code, ...report.stats };
  results = [...results.filter((item) => item.kind !== kind), result];
  await writeFile(resolve(output, 'summary.json'), JSON.stringify(results, null, 2) + '\n');
  console.log(JSON.stringify(result));
  if (code !== 0) process.exit(1);
}
