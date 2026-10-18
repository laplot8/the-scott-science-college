import { readFile, writeFile } from 'node:fs/promises';
const root = 'docs/evidence/ux-refinement';
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
async function measurements(label) {
  const summary = JSON.parse(await readFile(`${root}/performance/${label}/summary.json`, 'utf8'));
  for (const run of summary.runs) {
    const report = JSON.parse(
      await readFile(
        `${root}/performance/${label}/${run.page}-mobile-${run.round}.report.json`,
        'utf8',
      ),
    );
    run.imageBytes = report.audits['network-requests'].details.items
      .filter((item) => item.resourceType === 'Image')
      .reduce((sum, item) => sum + (item.transferSize ?? 0), 0);
  }
  return summary;
}
const before = await measurements('before-attached');
const after = await measurements('after-final');
const comparison = ['home', 'contact'].map((page) => {
  const metrics = ['lcpMs', 'tbtMs', 'cls', 'jsBytes', 'imageBytes', 'mainThreadMs'];
  const values = (data) => {
    const runs = data.runs.filter((run) => run.page === page);
    return Object.fromEntries(
      metrics.map((metric) => [metric, median(runs.map((run) => run[metric]))]),
    );
  };
  return { page, before: values(before), after: values(after) };
});
const geometryBefore = JSON.parse(await readFile(`${root}/before/browser-metrics.json`, 'utf8'));
const geometryAfter = JSON.parse(
  await readFile(`${root}/after-complete/browser-metrics.json`, 'utf8'),
);
const layout = await Promise.all(
  geometryAfter.results.map(async (record, i) => {
    const name = record.route === '/' ? 'home' : record.route.slice(1);
    const [beforePng, afterPng] = await Promise.all([
      readFile(`${root}/before/${name}-${record.width}.png`),
      readFile(`${root}/after-complete/${name}-${record.width}.png`),
    ]);
    return {
      route: record.route,
      width: record.width,
      headingBefore: geometryBefore.results[i].h1Top,
      headingAfter: record.h1Top,
      firstImageBefore: geometryBefore.results[i].images[0]?.top,
      firstImageAfter: record.images[0]?.top,
      footerGapBefore: geometryBefore.results[i].footerGap,
      footerGapAfter: record.footerGap,
      overflow: record.overflow,
      documentHeightBefore: beforePng.readUInt32BE(20),
      documentHeightAfter: afterPng.readUInt32BE(20),
    };
  }),
);
const notes = [
  'Three sequential mobile runs per page; same owned Edge/Lighthouse settings; final and retained pre-change production builds; repository build/test jobs stopped during audits.',
  'Lighthouse warns about CPU calibration; inspect all run-level benchmarkIndices and warnings. These are local lab observations, not a causal proof of speed improvement, field INP, p75 or production sign-off.',
  'LCP/CLS from screenshot capture runs are not used as performance evidence because those sessions run alongside interaction tests. Geometry is comparable at the same dimensions.',
  'Image transfers include priority hero and the bounded eager adjacent/nearby photographs. Distant collection images stay lazy; image counts differ intentionally with the carousel. No approved content was removed to improve scores.',
];
await writeFile(
  `${root}/comparison.json`,
  JSON.stringify(
    {
      checkedAt: new Date().toISOString(),
      beforeBuild: before.environment.buildId,
      afterBuild: after.environment.buildId,
      comparison,
      layout,
      notes,
    },
    null,
    2,
  ) + '\n',
);
console.log(JSON.stringify({ comparison, layout, notes }, null, 2));
