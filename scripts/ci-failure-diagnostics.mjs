import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const labels = [
  'Apply Online',
  'Get admissions guidance',
  'Check application availability',
  'Open photograph:',
  'No news published yet.',
];
const methods = [
  'toHaveCount',
  'toHaveLength',
  'toHaveAttribute',
  'toContainText',
  'toHaveText',
  'toHaveURL',
  'toBeVisible',
  'click',
];
function sourceLocation(value) {
  if (typeof value !== 'string') return null;
  const match = value
    .replaceAll('\\', '/')
    .match(/(?:apps\/web\/)?tests\/([A-Za-z0-9_./()[\]-]+\.spec\.ts)(?::(\d+):(\d+))?/);
  if (!match || match[1].split('/').includes('..')) return null;
  return {
    file: `apps/web/tests/${match[1]}`,
    ...(match[2] ? { line: Number(match[2]), column: Number(match[3]) } : {}),
  };
}
export function sanitizeReport(report) {
  const failures = [];
  function visit(suite) {
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) {
        for (const result of test.results ?? []) {
          if (!['failed', 'timedOut', 'interrupted'].includes(result.status)) continue;
          const errors = (result.errors ?? []).map((error) => {
            const message = String(error.message ?? '').replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '');
            const method = methods.find((name) => message.includes(name)) ?? null;
            const location =
              sourceLocation(error.stack) ??
              sourceLocation(error.location?.file) ??
              sourceLocation(spec.file);
            const count = (key) => {
              if (!['toHaveCount', 'toHaveLength'].includes(method)) return null;
              const value = message.match(new RegExp(`${key}:\\s*(\\d+)\\b`));
              return value && Number(value[1]) <= 10000 ? Number(value[1]) : null;
            };
            return {
              location,
              assertion: method,
              kind: /timeout|timed out/i.test(message) ? 'timeout' : 'assertion-or-test-error',
              publicLabels: labels.filter((label) => message.includes(label)),
              expectedCount: count('Expected'),
              receivedCount: count('Received'),
            };
          });
          failures.push({
            declaration: sourceLocation(spec.file),
            declarationLine: Number.isInteger(spec.line) ? spec.line : null,
            status: result.status,
            errors,
          });
        }
      }
    }
    for (const child of suite.suites ?? []) visit(child);
  }
  for (const suite of report.suites ?? []) visit(suite);
  return { schemaVersion: 1, failures };
}
async function collect(directory, results = []) {
  for (const item of await readdir(directory, { withFileTypes: true }).catch(() => [])) {
    const path = resolve(directory, item.name);
    if (item.isDirectory()) await collect(path, results);
    else if (
      item.isFile() &&
      /^(website|news|media|contact|admissions|intake|directory|private|shared|engineering|quality|private-production)-results\.json$/.test(
        item.name,
      )
    )
      results.push(path);
  }
  return results;
}
export async function writeDiagnostics(root = process.cwd()) {
  const source = resolve(root, 'docs/evidence/engineering-02');
  const reports = [];
  for (const file of await collect(source)) {
    try {
      const input = await readFile(file, 'utf8');
      if (Buffer.byteLength(input) > 16 * 1024 * 1024) continue;
      reports.push({
        report: relative(source, file).replaceAll('\\', '/'),
        ...sanitizeReport(JSON.parse(input)),
      });
    } catch {
      reports.push({ report: relative(source, file).replaceAll('\\', '/'), unreadable: true });
    }
  }
  const output = resolve(root, 'docs/evidence/ci-sanitized');
  await mkdir(output, { recursive: true });
  // No messages, stacks, snippets, attachments, titles, headers, config or traces are copied.
  await writeFile(
    resolve(output, 'website-failures.json'),
    JSON.stringify({ schemaVersion: 1, reports }, null, 2) + '\n',
  );
  console.log(
    JSON.stringify({
      sanitizedReports: reports.length,
      failures: reports.reduce((n, report) => n + (report.failures?.length ?? 0), 0),
    }),
  );
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href)
  await writeDiagnostics();
