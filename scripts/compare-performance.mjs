import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const root = resolve('docs/evidence/master-03/performance');
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const groups = {};
for (const label of ['before', process.env.AUDIT_AFTER_LABEL ?? 'after']) {
  const runs = [];
  for (const page of ['home', 'contact'])
    for (let round = 1; round <= 3; round++) {
      const r = JSON.parse(
        await readFile(resolve(root, label, `${page}-mobile-${round}.report.json`), 'utf8'),
      );
      const network = r.audits['network-requests'].details.items;
      const bytes = (kind, key = 'transferSize') =>
        network.filter((v) => v.resourceType === kind).reduce((sum, v) => sum + v[key], 0);
      const breakdown =
        r.audits['lcp-breakdown-insight']?.details?.items?.find((v) => v.type === 'table')?.items ??
        [];
      runs.push({
        page,
        round,
        performance: r.categories.performance.score * 100,
        accessibility: r.categories.accessibility.score * 100,
        bestPractices: r.categories['best-practices'].score * 100,
        lcpMs: r.audits['largest-contentful-paint'].numericValue,
        tbtMs: r.audits['total-blocking-time'].numericValue,
        cls: r.audits['cumulative-layout-shift'].numericValue,
        observedTtfbMs: breakdown.find((v) => v.subpart === 'timeToFirstByte')?.duration,
        jsTransferredBytes: bytes('Script'),
        jsDecodedBytes: bytes('Script', 'resourceSize'),
        cssTransferredBytes: bytes('Stylesheet'),
        mainThreadMs: r.audits['mainthread-work-breakdown'].numericValue,
        benchmarkIndex: r.environment.benchmarkIndex,
        settings: r.configSettings,
        version: r.lighthouseVersion,
        warnings: r.runWarnings,
      });
    }
  groups[label] = {
    runs,
    medians: ['home', 'contact'].map((page) => {
      const group = runs.filter((r) => r.page === page);
      return {
        page,
        ...Object.fromEntries(
          [
            'performance',
            'accessibility',
            'bestPractices',
            'lcpMs',
            'tbtMs',
            'cls',
            'observedTtfbMs',
            'jsTransferredBytes',
            'jsDecodedBytes',
            'cssTransferredBytes',
            'mainThreadMs',
            'benchmarkIndex',
          ].map((key) => [key, median(group.map((r) => r[key]))]),
        ),
      };
    }),
  };
}
const all = Object.values(groups).flatMap((g) => g.runs);
const settingsEqual = all.every(
  (r) =>
    JSON.stringify(r.settings) === JSON.stringify(all[0].settings) && r.version === all[0].version,
);
if (!settingsEqual)
  throw new Error('Lighthouse version/settings differ; do not claim comparable measurements.');
await writeFile(
  resolve(root, 'comparison.json'),
  JSON.stringify(
    {
      settingsEqual,
      caveats: [
        'Local lab runs, not field INP/p75.',
        'CPU benchmark variability remains visible; no causal claim about older Master Prompt02 scores.',
        'HTML route warm-up is explicit. Baseline derivative cache hit state was not separately recorded.',
      ],
      groups,
    },
    null,
    2,
  ) + '\n',
);
console.log(
  JSON.stringify({
    settingsEqual,
    medians: Object.fromEntries(Object.entries(groups).map(([key, value]) => [key, value.medians])),
  }),
);
