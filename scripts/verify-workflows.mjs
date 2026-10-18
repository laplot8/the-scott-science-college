import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const output = resolve('docs/evidence/phase-24'),
  logs = resolve('.local/release-checks');
await mkdir(output, { recursive: true });
await mkdir(logs, { recursive: true });
const cases = [
  ['news', 'playwright.news.config.ts'],
  ['media', 'playwright.media.config.ts'],
  ['contact', 'playwright.contact-programs.config.ts'],
  ['program-admissions', 'playwright.program-admissions.config.ts'],
  ['intake', 'playwright.intake.config.ts'],
  ['directory', 'playwright.directory.config.ts'],
  ['website', 'playwright.website.config.ts'],
  ['private', 'playwright.private.config.ts'],
  ['production-build', null],
  ['private-production', 'playwright.private-production.config.ts'],
];
const environment = {
  ...process.env,
  SCOTT_NEWS_EVIDENCE_DIR: '../../docs/evidence/phase-24/news',
  SCOTT_MEDIA_EVIDENCE_DIR: '../../docs/evidence/phase-24/media',
  SCOTT_CONTACT_EVIDENCE_DIR: '../../docs/evidence/phase-24/contact',
  SCOTT_ADMISSIONS_EVIDENCE_DIR: '../../docs/evidence/phase-24/program-admissions',
  SCOTT_INTAKE_EVIDENCE_DIR: '../../docs/evidence/phase-24/intake',
  SCOTT_DIRECTORY_EVIDENCE_DIR: '../../docs/evidence/phase-24/directory',
  SCOTT_RECRUITMENT_EVIDENCE_DIR: '../../docs/evidence/phase-24/recruitment',
  SCOTT_SUPPORT_EVIDENCE_DIR: '../../docs/evidence/phase-24/support',
  SCOTT_PRIVATE_PRODUCTION_EVIDENCE_DIR: '../../docs/evidence/phase-24/production',
  SCOTT_WEBSITE_EVIDENCE_ROOT: '../../docs/evidence/phase-24',
};
const results = [];
for (const [name, config] of cases) {
  const args = config
    ? ['--filter', '@scott/web', 'exec', 'playwright', 'test', '--config', config]
    : ['build'];
  const command = `pnpm ${args.join(' ')}`,
    start = Date.now();
  console.log(`Running ${name}…`);
  let text = '';
  const code = await new Promise((ok, fail) => {
    const child = spawn(
      process.platform === 'win32' ? command : 'pnpm',
      process.platform === 'win32' ? [] : args,
      { env: environment, shell: process.platform === 'win32', stdio: ['ignore', 'pipe', 'pipe'] },
    );
    const receive = (chunk) => {
      text += chunk;
    };
    child.stdout.on('data', receive);
    child.stderr.on('data', receive);
    child.on('error', fail);
    child.on('exit', ok);
  });
  await writeFile(resolve(logs, `${name}.log`), text);
  const summary =
    text.match(/\b\d+ passed[^\r\n]*/g)?.at(-1) ??
    (code === 0 ? 'Build passed' : 'See private local log');
  results.push({ name, command, exitCode: code, durationMs: Date.now() - start, summary });
  await writeFile(
    resolve(output, 'workflow-results.json'),
    JSON.stringify({ checkedAt: new Date().toISOString(), results }, null, 2) + '\n',
  );
  console.log(`${name}: ${summary}, exit ${code}`);
  if (code !== 0) {
    console.error(text.slice(-7000));
    process.exitCode = 1;
    break;
  }
}
