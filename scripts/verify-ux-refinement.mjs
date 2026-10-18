import { readFile, writeFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root = 'docs/evidence/ux-refinement';
const json = async (path) => JSON.parse(await readFile(path, 'utf8'));
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function cases(report) {
  const values = [];
  function visit(suite) {
    for (const spec of suite.specs ?? [])
      for (const test of spec.tests ?? [])
        values.push({
          key: `${test.projectName}:${spec.file}:${spec.title}`,
          passed: test.results?.at(-1)?.status === 'passed' && test.status !== 'flaky',
        });
    for (const child of suite.suites ?? []) visit(child);
  }
  for (const suite of report.suites ?? []) visit(suite);
  return values;
}
const matrix = await json(`${root}/matrix/final-results.json`);
const rerun = await json(`${root}/matrix/interaction-final-results.json`);
const merged = new Map(cases(matrix).map((item) => [item.key, item]));
for (const item of cases(rerun)) merged.set(item.key, item);
assert(
  merged.size === 87 && [...merged.values()].every((item) => item.passed),
  'Unresolved full-site matrix case.',
);
const interactions = await json(`${root}/interactions.json`);
assert(
  interactions.stats.expected === 33 &&
    !interactions.stats.unexpected &&
    !interactions.stats.skipped &&
    !interactions.stats.flaky &&
    cases(interactions).every((item) => item.passed),
  'Final UX interaction checks are not all passed.',
);
const workflows = await json(`${root}/workflows/summary.json`);
assert(
  workflows.length === 8 &&
    workflows.every(
      (item) => item.exitCode === 0 && !item.unexpected && !item.flaky && !item.skipped,
    ),
  'A synthetic workflow remains incomplete or failing.',
);
const geometry = await json(`${root}/after-complete/browser-metrics.json`);
assert(
  geometry.results.length === 12 &&
    geometry.results.every((item) => !item.overflow && Math.abs(item.footerGap) < 1),
  'A final captured layout overflows or has a footer gap.',
);
const files = await json(`${root}/file-hashes.json`);
for (const file of files.files) {
  await access(file.path);
  assert(
    createHash('sha256')
      .update(await readFile(file.path))
      .digest('hex') === file.sha256,
    `Source hash changed: ${file.path}`,
  );
}
const unit = await readFile('.local/ux-unit-final.log', 'utf8');
assert(
  /Tests\s+101 passed \(101\)/.test(unit),
  'The final101 unit cases were not recorded as passing.',
);
const integration = await readFile('.local/ux-integration-serial.log', 'utf8');
assert(
  /Tests\s+60 passed \(60\)/.test(integration),
  'The60 integration cases were not recorded as passing.',
);
const performance = await json(`${root}/comparison.json`);
const result = {
  checkedAt: new Date().toISOString(),
  sourceFiles: files.files.length,
  unitCases: 101,
  integrationCases: 60,
  matrixIdentities: merged.size,
  matrixInitial: matrix.stats,
  matrixCorrectedInteractionRerun: rerun.stats,
  finalUxCases: interactions.stats,
  syntheticWorkflows: workflows,
  finalCapturedLayouts: geometry.results.length,
  performance: performance.comparison,
  limits: performance.notes,
  deploymentPerformed: false,
};
await writeFile(`${root}/final-evidence.json`, JSON.stringify(result, null, 2) + '\n');
console.log(
  JSON.stringify({
    sourceFiles: result.sourceFiles,
    unitCases: 101,
    integrationCases: 60,
    matrixIdentities: merged.size,
    finalUxCases: 33,
    syntheticWorkflowCases: workflows.reduce((sum, item) => sum + item.expected, 0),
    finalCapturedLayouts: 12,
  }),
);
