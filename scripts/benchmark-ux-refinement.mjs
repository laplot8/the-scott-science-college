import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { cpus, platform, release } from 'node:os';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(resolve('apps/web/package.json'));
const { chromium } = require('@playwright/test');

const origin = process.env.AUDIT_BASE_URL ?? 'http://127.0.0.1:4500';
if (!['127.0.0.1', 'localhost'].includes(new URL(origin).hostname))
  throw new Error('Benchmarks must target a local review instance.');
const label = process.env.AUDIT_LABEL;
if (!label || !/^[a-z0-9-]+$/.test(label)) throw new Error('Supply a new AUDIT_LABEL.');
const out = resolve('docs/evidence/ux-refinement/performance', label);
await mkdir(out, { recursive: true });
try {
  await access(resolve(out, 'environment.json'));
  throw new Error('Preserve previous measurements: choose a new label.');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const chromeFlags =
  '--headless=new --disable-gpu --no-first-run --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling --disable-features=CalculateNativeWinOcclusion';
const tool = resolve('.local/lighthouse/node_modules/lighthouse/cli/index.js');
const buildId = await readFile('apps/web/.next-engineering/BUILD_ID', 'utf8');
const environment = {
  label,
  origin,
  startedAt: new Date().toISOString(),
  node: process.version,
  os: `${platform()} ${release()}`,
  cpu: cpus()[0]?.model,
  logicalCpus: cpus().length,
  chromePath: process.env.CHROME_PATH,
  chromeFlags,
  buildId: buildId.trim(),
  buildIdHash: createHash('sha256').update(buildId).digest('hex'),
  method:
    'Sequential alternating home/contact; three mobile runs per page; owned Edge instance reused, Lighthouse clears storage per run. Both HTML routes and responsive screenshots warmed before measurements; no simultaneous repository build/test jobs. Derivative-cache equivalence is not independently established.',
};
await writeFile(resolve(out, 'environment.json'), JSON.stringify(environment, null, 2) + '\n');
for (const path of ['/', '/contact']) {
  const response = await fetch(new URL(path, origin));
  if (!response.ok) throw new Error(`Warm-up failed: ${response.status}`);
  await response.arrayBuffer();
}
const runs = [];
// Use the project's tested browser launcher; Lighthouse attaches to this owned local instance.
const browser = await chromium.launch({
  channel: 'msedge',
  args: [
    '--remote-debugging-port=9225',
    ...chromeFlags.split(' ').filter((flag) => !flag.startsWith('--headless')),
  ],
});
try {
  for (let round = 1; round <= 3; round++) {
    for (const [page, path] of [
      ['home', '/'],
      ['contact', '/contact'],
    ]) {
      const prefix = resolve(out, `${page}-mobile-${round}`);
      const args = [
        tool,
        new URL(path, origin).href,
        '--quiet',
        '--port=9225',
        `--chrome-flags=${chromeFlags}`,
        '--max-wait-for-fcp=60000',
        '--throttling-method=simulate',
        '--form-factor=mobile',
        '--only-categories=performance,accessibility,best-practices,seo',
        '--output=json',
        '--output=html',
        `--output-path=${prefix}`,
      ];
      await writeFile(
        `${prefix}.command.json`,
        JSON.stringify({ executable: process.execPath, args }, null, 2) + '\n',
      );
      await new Promise((ok, fail) => {
        const child = spawn(process.execPath, args, { stdio: 'inherit', env: process.env });
        child.on('error', fail);
        child.on('exit', (code) =>
          code === 0 ? ok() : fail(new Error(`Lighthouse exited ${code}`)),
        );
      });
      const report = JSON.parse(await readFile(`${prefix}.report.json`, 'utf8'));
      if (report.runtimeError) throw new Error(report.runtimeError.message);
      const resources = report.audits['network-requests'].details.items;
      const sum = (kind) =>
        resources
          .filter((r) => r.resourceType === kind)
          .reduce((total, r) => total + (r.transferSize ?? 0), 0);
      const run = {
        page,
        round,
        version: report.lighthouseVersion,
        fetchTime: report.fetchTime,
        environment: report.environment,
        settings: report.configSettings,
        categories: Object.fromEntries(
          Object.entries(report.categories).map(([key, value]) => [key, value.score]),
        ),
        lcpMs: report.audits['largest-contentful-paint'].numericValue,
        tbtMs: report.audits['total-blocking-time'].numericValue,
        fcpMs: report.audits['first-contentful-paint'].numericValue,
        cls: report.audits['cumulative-layout-shift'].numericValue,
        jsBytes: sum('Script'),
        cssBytes: sum('Stylesheet'),
        mainThreadMs: report.audits['mainthread-work-breakdown'].numericValue,
        warnings: report.runWarnings,
      };
      runs.push(run);
      await writeFile(resolve(out, 'runs.json'), JSON.stringify(runs, null, 2) + '\n');
      console.log(
        JSON.stringify({
          page,
          round,
          performance: run.categories.performance,
          lcpMs: run.lcpMs,
          tbtMs: run.tbtMs,
          benchmark: run.environment.benchmarkIndex,
          warnings: run.warnings,
        }),
      );
    }
  }
} finally {
  await browser.close();
}
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const metrics = ['lcpMs', 'tbtMs', 'fcpMs', 'cls', 'jsBytes', 'cssBytes', 'mainThreadMs'];
const medians = ['home', 'contact'].map((page) => {
  const group = runs.filter((r) => r.page === page);
  return {
    page,
    count: group.length,
    performance: median(group.map((r) => r.categories.performance)),
    ...Object.fromEntries(metrics.map((key) => [key, median(group.map((r) => r[key]))])),
    benchmarkIndices: group.map((r) => r.environment.benchmarkIndex),
  };
});
await writeFile(
  resolve(out, 'summary.json'),
  JSON.stringify({ environment, medians, runs }, null, 2) + '\n',
);
console.log(JSON.stringify({ medians }));
