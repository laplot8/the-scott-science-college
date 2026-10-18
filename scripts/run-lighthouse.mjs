import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const base = process.env.AUDIT_BASE_URL ?? 'http://localhost:4200';
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname))
  throw new Error('Audit only an explicitly local staging instance.');
const tool = resolve('.local/lighthouse/node_modules/lighthouse/cli/index.js'),
  out = resolve(process.env.AUDIT_OUTPUT_DIR ?? 'docs/evidence/phase-23/lighthouse');
await mkdir(out, { recursive: true });
const results = [];
for (const [name, path] of [
  ['home', '/'],
  ['contact', '/contact'],
])
  for (const device of ['mobile', 'desktop']) {
    const prefix = resolve(out, `${name}-${device}-${process.env.AUDIT_LABEL ?? 'verified'}`);
    const args = [
      tool,
      new URL(path, base).href,
      '--quiet',
      `--chrome-flags=${process.env.AUDIT_CHROME_FLAGS ?? '--headless --no-first-run'}`,
      ...(process.env.AUDIT_MAX_WAIT_FCP
        ? [`--max-wait-for-fcp=${Number(process.env.AUDIT_MAX_WAIT_FCP)}`]
        : []),
      '--only-categories=performance,accessibility,best-practices,seo',
      '--output=json',
      '--output=html',
      `--output-path=${prefix}`,
      ...(device === 'desktop' ? ['--preset=desktop'] : []),
    ];
    await new Promise((ok, fail) => {
      const child = spawn(process.execPath, args, { stdio: 'inherit', env: process.env });
      child.on('error', fail);
      child.on('exit', (code) =>
        code === 0 ? ok() : fail(new Error(`Lighthouse exited ${code}`)),
      );
    });
    const r = JSON.parse(await readFile(`${prefix}.report.json`, 'utf8'));
    results.push({
      name,
      device,
      url: r.finalDisplayedUrl,
      version: r.lighthouseVersion,
      fetchTime: r.fetchTime,
      userAgent: r.userAgent,
      environment: r.environment,
      settings: r.configSettings,
      categories: Object.fromEntries(
        Object.entries(r.categories).map(([key, v]) => [key, v.score]),
      ),
      lcpMs: r.audits['largest-contentful-paint'].numericValue,
      cls: r.audits['cumulative-layout-shift'].numericValue,
      tbtMs: r.audits['total-blocking-time'].numericValue,
      warnings: r.runWarnings,
      failedAudits: Object.values(r.audits)
        .filter((a) => a.score !== null && a.score < 1)
        .map((a) => ({ id: a.id, title: a.title, value: a.displayValue })),
    });
    console.log(JSON.stringify(results.at(-1)));
  }
await writeFile(resolve(out, 'summary.json'), JSON.stringify(results, null, 2) + '\n');
