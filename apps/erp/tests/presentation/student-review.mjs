// Database-free rendering of real components; no authenticated ERP authority.
import { createRequire } from 'node:module';
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { dirname, resolve, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const erp = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(resolve(erp, 'package.json'));
const { build } = require(
  require.resolve('esbuild', { paths: [dirname(require.resolve('tsx/package.json'))] }),
);
const { chromium, expect } = require('@playwright/test');
const phase = process.argv[2];
assert(['before', 'after'].includes(phase));
const out = resolve(erp, '../../.local/portal-student-phase3-simple', phase);
await mkdir(out, { recursive: true });
if (phase === 'before')
  await readFile(
    resolve(
      erp,
      '../../.local/portal-student-phase3-simple/source-before/apps/erp/src/components/workspace-navigation.tsx',
    ),
  );
const fixtureBuild = await build({
  entryPoints: [resolve(erp, 'tests/presentation/student-fixtures.ts')],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});
const fixture = await import(
  'data:text/javascript;base64,' +
    Buffer.from(fixtureBuild.outputFiles[0].contents).toString('base64')
);
const navigation = `import {useSyncExternalStore} from 'react';const subscribe=cb=>{addEventListener('popstate',cb);return()=>removeEventListener('popstate',cb)};export const usePathname=()=>useSyncExternalStore(subscribe,()=>location.pathname,()=>'/dashboard');export const useSearchParams=()=>new URLSearchParams(useSyncExternalStore(subscribe,()=>location.search,()=>''));export const useRouter=()=>({push:url=>{history.pushState(null,'',url);dispatchEvent(new PopStateEvent('popstate'))},replace:url=>{history.replaceState(null,'',url);dispatchEvent(new PopStateEvent('popstate'))},refresh:()=>{}});`;
const entry = `import React from 'react';import{createRoot}from'react-dom/client';import{usePathname,useSearchParams}from'next/navigation';import Layout from '${resolve(erp, 'src/app/layout.tsx')}';import{WorkspaceShell}from'${resolve(erp, 'src/components/workspace-shell.tsx')}';import{DashboardWorkspace}from'${resolve(erp, 'src/components/dashboard-workspace.tsx')}';import{SchedulingWorkspace}from'${resolve(erp, 'src/components/scheduling-workspace.tsx')}';import{LearningWorkspace}from'${resolve(erp, 'src/components/learning-workspace.tsx')}';import{AssessmentWorkspace}from'${resolve(erp, 'src/components/assessment-workspace.tsx')}';import{studentAccount,studentDay}from'${resolve(erp, 'tests/presentation/student-fixtures.ts')}';const me=studentAccount();function Review(){const path=usePathname(),params=useSearchParams(),title=path==='/dashboard'?'Dashboard':path==='/timetable'?'Class timetable':path==='/assessments'?'Tests, examinations and results':'Diary, homework and materials';return <Layout><title>Synthetic Student component review</title><p style={{padding:10,background:'#fff4d6',color:'#15364A',fontSize:13,textAlign:'center'}}>SYNTHETIC STUDENT REVIEW · No authenticated session or database</p><WorkspaceShell me={me} title={title} eyebrow="SYNTHETIC COMPONENT REVIEW">{path==='/dashboard'?<DashboardWorkspace roles={me.roles} actions={me.actions} userId={me.id} today={studentDay}/>:path==='/timetable'?<SchedulingWorkspace csrf={me.csrf} manage={false} publish={false} availability={false} studying today={studentDay}/>:path==='/assessments'?<AssessmentWorkspace csrf={me.csrf} actions={me.actions} userId={me.id}/>:<LearningWorkspace key={params.get('review')} csrf={me.csrf} actions={me.actions} userId={me.id}/>}</WorkspaceShell></Layout>}createRoot(document).render(<Review/>);`;
const virtual = {
  'next/navigation': navigation,
  'next/link': `import{useRouter}from'next/navigation';export default function Link({href,children,...p}){const r=useRouter();return <a href={href} {...p} onClick={e=>{p.onClick?.(e);if(!e.defaultPrevented&&e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&href.startsWith('/')){e.preventDefault();r.push(href)}}}>{children}</a>}`,
  'next/image': `export default function Image({src,priority,...p}){return <img src={typeof src==='string'?src:src.src} {...p}/>}`,
};
const bundle = await build({
  stdin: { contents: entry, loader: 'tsx', resolveDir: erp },
  bundle: true,
  write: false,
  outdir: out,
  format: 'iife',
  platform: 'browser',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.png': 'file', '.woff2': 'file' },
  plugins: [
    ...(phase === 'before'
      ? [
          {
            name: 'verified-prechange-source-only',
            setup(b) {
              b.onLoad({ filter: /\.(tsx|css)$/ }, async (args) => {
                if (!args.path.startsWith(erp + '/src/')) return;
                const relative = 'apps/erp/' + args.path.slice(erp.length + 1);
                const baseline = resolve(
                  erp,
                  '../../.local/portal-student-phase3-simple/source-before',
                  relative,
                );
                let raw;
                try {
                  raw = await readFile(baseline);
                } catch (error) {
                  if (error.code === 'ENOENT') return;
                  throw error;
                }
                const hashes = JSON.parse(
                  await readFile(
                    resolve(erp, '../../.local/portal-student-phase3-simple/source-before.json'),
                    'utf8',
                  ),
                );
                assert.equal(createHash('sha256').update(raw).digest('hex'), hashes[relative]);
                return {
                  contents: raw,
                  resolveDir: dirname(args.path),
                  loader: extname(args.path) === '.css' ? 'css' : 'tsx',
                };
              });
            },
          },
        ]
      : []),
    {
      name: 'test-navigation-only',
      setup(b) {
        b.onResolve({ filter: /^next\/(navigation|link|image)$/ }, (a) => ({
          path: a.path,
          namespace: 'review',
        }));
        b.onLoad({ filter: /.*/, namespace: 'review' }, (a) => ({
          contents: virtual[a.path],
          loader: 'tsx',
          resolveDir: erp,
        }));
      },
    },
  ],
});
const files = new Map(bundle.outputFiles.map((f) => [basename(f.path), f.contents]));
const js = [...files.keys()].find((f) => f.endsWith('.js')),
  css = [...files.keys()].find((f) => f.endsWith('.css'));
assert(js && css);
const server = createServer((req, res) => {
  const p = new URL(req.url, 'http://127.0.0.1').pathname;
  if (p.startsWith('/api/')) {
    res.writeHead(403);
    res.end();
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const file = files.get(p.slice(1));
  if (file) {
    res.setHeader(
      'Content-Type',
      { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }[
        extname(p)
      ],
    );
    res.end(file);
    return;
  }
  res.setHeader('Content-Type', 'text/html');
  res.end(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/${css}"></head><body><script src="/${js}"></script></body></html>`,
  );
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
assert(![3000, 4600, 4602, 27028].includes(port));
let browser,
  screen = 'dashboard',
  allowSyntheticWrite = false,
  acceptSyntheticUnload = false,
  scenario = 'normal';
const writes = [],
  reads = [],
  unexpected = [],
  errors = [],
  rows = [],
  axe = [];
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
  const context = await browser.newContext({ deviceScaleFactor: 1 });
  await context.route('**/*', async (route) => {
    const request = route.request(),
      u = new URL(request.url()),
      endpoint = u.pathname.replace(/\/$/, '');
    if (u.origin !== `http://127.0.0.1:${port}`) {
      unexpected.push(u.pathname);
      return route.abort();
    }
    if (!u.pathname.startsWith('/api/')) return route.continue();
    if (request.method() !== 'GET') {
      if (!allowSyntheticWrite) {
        unexpected.push(u.pathname);
        return route.abort();
      }
      writes.push({
        path: endpoint,
        body: request.postDataJSON(),
        csrf: request.headers()['x-csrf-token'],
        idempotency: !!request.headers()['idempotency-key'],
      });
      return route.fulfill({
        status: 400,
        json: {
          ok: false,
          error: {
            message:
              'Synthetic validation rejection: submission deadline has passed. No data written.',
          },
        },
      });
    }
    reads.push(u.pathname + u.search);
    if (scenario === 'error')
      return route.fulfill({
        status: 503,
        json: { ok: false, error: { message: 'Synthetic source unavailable. Retry safely.' } },
      });
    if (scenario === 'loading') await new Promise((r) => setTimeout(r, 1500));
    let data;
    if (endpoint === '/api/dashboard') data = fixture.studentDashboard();
    else if (endpoint === '/api/scheduling/week')
      data = fixture.studentWeek(u.searchParams.get('start') ?? fixture.studentDay);
    else if (endpoint === '/api/learning/view') {
      data = fixture.studentLearning(
        screen === 'submission' ? 'Draft' : scenario === 'reviewed' ? 'Reviewed' : 'none',
      );
      const kind = u.searchParams.get('kind'),
        search = u.searchParams.get('search');
      if (kind && kind !== 'All') data.items = data.items.filter((i) => i.kind === kind);
      if (search)
        data.items = data.items.filter((i) => i.title.toLowerCase().includes(search.toLowerCase()));
      data.total = data.items.length;
      if (scenario === 'many') {
        const item = data.items.find((i) => i.kind === 'Assignment') ?? data.items[0];
        const all = Array.from({ length: 21 }, (_, i) => ({
          ...item,
          _id: `00000000-0000-4000-8000-0000000001${String(i).padStart(2, '0')}`,
          title: `Synthetic homework page record ${i + 1}`,
        }));
        const page = Number(u.searchParams.get('page') ?? 1);
        data.items = all.slice((page - 1) * 20, page * 20);
        data.total = 21;
        data.page = page;
      }
    } else if (endpoint === '/api/assessments/view') data = fixture.studentAssessment();
    else if (endpoint === '/api/assessments/results') {
      data = fixture.studentResultsFixture();
      const subject = u.searchParams.get('subjectId');
      if (subject) {
        data.rows = data.rows.filter((r) => r.subjectId === subject);
        data.summary = {
          ...data.summary,
          recorded: data.rows.filter((r) => r.status === 'Scored').length,
          notRecorded: data.rows.filter((r) => r.status === 'NotRecorded').length,
          absent: data.rows.filter((r) => r.status === 'Absent').length,
          exempt: data.rows.filter((r) => r.status === 'Exempt').length,
          totalUnits: 0,
          assessedMaximumUnits: data.rows
            .filter((r) => r.status === 'Scored')
            .reduce((n, r) => n + r.maximumUnits, 0),
        };
      }
    } else if (endpoint === '/api/communications/inbox') data = { unread: 0, notifications: [] };
    else {
      unexpected.push(u.pathname);
      return route.abort();
    }
    if (scenario === 'empty') {
      if ('rows' in data) {
        data.rows = [];
        if ('summary' in data)
          data.summary = {
            recorded: 0,
            notRecorded: 0,
            absent: 0,
            exempt: 0,
            totalUnits: 0,
            assessedMaximumUnits: 0,
            complete: false,
            percentageBasisPoints: null,
            grade: null,
          };
      }
      if ('items' in data) {
        data.items = [];
        data.submissions = [];
        data.files = [];
        data.diaryGroups = [];
        data.total = 0;
        data.widgets = { today: 0, tomorrow: 0, deadlines: [] };
      }
      if ('cards' in data) {
        data.cards = [];
        data.journeys = [];
        data.exceptions = [];
        data.total = 0;
      }
    }
    if (scenario === 'long') {
      if ('rows' in data && data.rows.length) {
        data.rows[0].subjectName =
          'Synthetic extended interdisciplinary scientific inquiry and analytical reasoning';
        if ('title' in data.rows[0])
          data.rows[0].title = 'Synthetic long assessment title for readable narrow result cards';
      }
      if ('items' in data && data.items.length) {
        data.items[0].title =
          'Synthetic extended homework instructions and subject context for a narrow viewport';
        data.items[0].subjectName =
          'Synthetic extended interdisciplinary scientific inquiry and analytical reasoning';
      }
    }
    return route.fulfill({ status: 200, json: { ok: true, data } });
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) =>
    d.type() === 'beforeunload' && acceptSyntheticUnload ? d.accept() : d.dismiss(),
  );
  async function open(name, width) {
    screen = name;
    await page.setViewportSize({ width, height: 960 });
    const path =
      name === 'dashboard'
        ? '/dashboard'
        : name === 'timetable'
          ? '/timetable'
          : name === 'results'
            ? '/assessments'
            : `/learning?review=${name}`;
    await page.goto(`http://127.0.0.1:${port}${path}`);
    if (scenario === 'error') await page.getByRole('alert').first().waitFor();
    else if (scenario === 'loading')
      await page
        .getByRole('status')
        .filter({ hasText: /Loading/ })
        .first()
        .waitFor();
    else if (name === 'dashboard') {
      await page.locator('.dashboard-intro').waitFor();
      if (phase === 'after' && !['empty', 'error', 'loading'].includes(scenario)) {
        await page
          .getByRole('region', { name: 'My authorized daily sources', exact: true })
          .waitFor();
        await page
          .getByText(
            'No own submissions in the returned learning records. Open homework to review each published assignment.',
            { exact: true },
          )
          .waitFor();
        await expect(
          page
            .getByRole('region', { name: 'My published schedule', exact: true })
            .getByRole('article'),
        ).toHaveCount(2);
      }
    } else if (name === 'timetable')
      await page.getByRole('button', { name: 'Show list', exact: true }).waitFor();
    else if (name === 'results')
      await page
        .getByRole('heading', { name: 'Own published result history', exact: true })
        .waitFor();
    else await page.getByRole('heading', { name: 'Subject diary and work', exact: true }).waitFor();
    if (phase === 'after' && !['error', 'loading'].includes(scenario))
      await expect(
        page.locator('.student-experience [role="status"]').filter({ hasText: /^Loading/ }),
      ).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
  }
  async function scan(label) {
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const result = await page.evaluate(() =>
      window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
      }),
    );
    axe.push({ label, ids: result.violations.map((v) => v.id) });
    assert.deepEqual(result.violations, []);
  }
  for (const name of ['dashboard', 'timetable', 'learning', 'submission', 'results'])
    for (const width of [320, 360, 390, 768, 1024, 1440]) {
      scenario = 'normal';
      await open(name, width);
      if (name === 'timetable')
        await expect(page.getByRole('button', { name: 'Show list', exact: true })).toBeEnabled();
      if (name === 'results')
        await expect(
          page.getByRole('cell', { name: /^Synthetic zero-score assessment/ }),
        ).toBeVisible();
      const row = await page.evaluate(() => ({
        width: innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
        firstAcademicTaskY:
          document.querySelector('.dashboard-tasks a[href="/timetable"]')?.getBoundingClientRect()
            .y ?? null,
        firstLearningTaskY:
          document.querySelector('.dashboard-tasks a[href="/learning"]')?.getBoundingClientRect()
            .y ?? null,
        firstResultsTaskY:
          document.querySelector('.dashboard-tasks a[href="/assessments"]')?.getBoundingClientRect()
            .y ?? null,
        firstTaskY: document.querySelector('.dashboard-tasks a')?.getBoundingClientRect().y ?? null,
      }));
      rows.push({ screen: name, ...row });
      await page.screenshot({ path: resolve(out, `${name}-${width}.png`), fullPage: true });
      if (phase === 'after') {
        assert(row.scrollWidth <= width);
        await scan(`${name}-${width}`);
        const targets = await page.locator('.student-experience').evaluateAll((roots) =>
          roots
            .flatMap((root) => [
              ...root.querySelectorAll(
                'a,button,input:not([type="checkbox"]),select,textarea,label.check',
              ),
            ])
            .filter((e) => e.getBoundingClientRect().width > 0)
            .map((e) => ({
              name: e.textContent?.trim() || e.getAttribute('name'),
              width: e.getBoundingClientRect().width,
              height: e.getBoundingClientRect().height,
            })),
        );
        assert(
          targets.every((t) => t.width >= 44 && t.height >= 44),
          JSON.stringify(targets.filter((t) => t.width < 44 || t.height < 44)),
        );
        if (name === 'results') {
          await expect(
            page
              .getByRole('table', { name: 'Own published results', exact: true })
              .getByRole('cell', { name: '0.00 / 100.00', exact: true }),
          ).toBeVisible();
          assert(
            await page.evaluate(
              () =>
                document.querySelector('body > footer').getBoundingClientRect().top >=
                document.querySelector('.student-result-table').getBoundingClientRect().bottom,
            ),
          );
        }
        await expect(
          page.getByRole('heading', { name: 'Create diary, homework or material', exact: true }),
        ).toHaveCount(0);
        await expect(
          page.getByRole('button', { name: 'Apply publication transition', exact: true }),
        ).toHaveCount(0);
      }
    }
  if (phase === 'after') {
    for (const state of ['empty', 'error', 'loading', 'long'])
      for (const name of ['dashboard', 'learning', 'results']) {
        scenario = state;
        await open(name, 320);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.screenshot({ path: resolve(out, `${name}-${state}-320.png`), fullPage: true });
        await scan(`${name}-${state}-320`);
      }
    scenario = 'normal';
    await open('timetable', 390);
    await page.getByRole('button', { name: 'Show list', exact: true }).click();
    const region = page.getByRole('region', {
      name: 'Authorized weekly lessons; scroll horizontally',
      exact: true,
    });
    await region.focus();
    await expect(region).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => region.evaluate((e) => e.scrollLeft)).toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Next week', exact: true }).click();
    await expect.poll(() => reads.some((p) => p.includes('start=2026-11-04'))).toBe(true);
    await page.getByRole('button', { name: 'Open workspace menu', exact: true }).click();
    const nav = page.getByRole('navigation', { name: 'ERP account navigation', exact: true });
    await expect(nav.locator('a[href="/timetable"]')).toHaveAttribute('aria-current', 'page');
    await expect(nav.locator('a[href="/timetable"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(
      page.getByRole('button', { name: 'Open workspace menu', exact: true }),
    ).toBeFocused();
    await open('learning', 390);
    await page.getByLabel('Search your learning records', { exact: true }).fill('not-matching');
    await page.getByRole('button', { name: 'Apply learning filters', exact: true }).click();
    await expect(
      page.getByText('No learning records match these filters.', { exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'All authorized work', exact: true }).click();
    await expect(
      page.getByRole('article', { name: 'Synthetic homework: explain your method', exact: true }),
    ).toBeVisible();
    scenario = 'many';
    await open('learning', 390);
    await page.getByRole('button', { name: 'Next learning page', exact: true }).click();
    await expect(
      page.getByRole('article', { name: 'Synthetic homework page record 21', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Previous learning page', exact: true }).click();
    await expect(
      page.getByRole('article', { name: 'Synthetic homework page record 1', exact: true }),
    ).toBeVisible();
    scenario = 'normal';
    await open('submission', 390);
    await expect(
      page.locator('a[href="/api/learning/files/00000000-0000-4000-8000-000000000030"]'),
    ).toHaveCount(1);
    await expect(
      page.locator('a[href="/api/learning/files/00000000-0000-4000-8000-000000000031"]'),
    ).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Submit own work', exact: true })).toBeEnabled();
    await page
      .getByRole('checkbox', { name: 'I confirm this submission attempt', exact: true })
      .check();
    allowSyntheticWrite = true;
    await page.getByRole('button', { name: 'Submit own work', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('submission deadline has passed');
    allowSyntheticWrite = false;
    assert.equal(writes.length, 1);
    assert.equal(
      writes[0].path,
      '/api/learning/submissions/00000000-0000-4000-8000-000000000023/submit',
    );
    assert.deepEqual(writes[0].body, { version: 1, confirm: true });
    assert(writes[0].csrf && writes[0].idempotency);
    await page.screenshot({ path: resolve(out, 'submission-rejected-390.png'), fullPage: true });
    acceptSyntheticUnload = true;
    scenario = 'reviewed';
    await open('learning', 390);
    await expect(
      page.getByText('Teacher feedback: Synthetic feedback: explain the second step.', {
        exact: true,
      }),
    ).toBeVisible();
    await page.screenshot({ path: resolve(out, 'submission-reviewed-390.png'), fullPage: true });
    scenario = 'normal';
    await open('results', 390);
    await page
      .getByLabel('Subject filter', { exact: true })
      .selectOption('00000000-0000-4000-8000-000000000060');
    await page.getByRole('button', { name: 'Filter own results', exact: true }).click();
    await expect(
      page.getByRole('cell', { name: /^Synthetic zero-score assessment/ }),
    ).toBeVisible();
    await expect(page.getByText('Synthetic Absent assessment', { exact: true })).toHaveCount(0);
    await expect
      .poll(() => reads.some((p) => p.includes('subjectId=00000000-0000-4000-8000-000000000060')))
      .toBe(true);
    await page.getByLabel('Subject filter', { exact: true }).focus();
    assert(
      await page
        .getByLabel('Subject filter', { exact: true })
        .evaluate((e) => getComputedStyle(e).outlineStyle !== 'none'),
    );
    await page.screenshot({ path: resolve(out, 'results-focus-390.png'), fullPage: true });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert(
      await page
        .locator('.navigation-group a')
        .first()
        .evaluate((e) => getComputedStyle(e).transitionDuration === '0s'),
    );
  }
  assert.deepEqual(unexpected, []);
  assert.deepEqual(errors, []);
  await writeFile(
    resolve(out, 'results.json'),
    JSON.stringify(
      {
        phase,
        componentOnly: true,
        authenticatedAcceptance: false,
        databaseConnected: false,
        rows,
        axe,
        pageErrors: errors,
        unexpectedNetworkRequests: unexpected,
        syntheticRejectedWriteCount: writes.length,
        apiReads: reads,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(
    JSON.stringify({
      phase,
      screens: 5,
      widthCases: rows.length,
      axeScans: axe.length,
      unexpectedRequests: unexpected.length,
      pageErrors: errors.length,
      databaseConnected: false,
    }),
  );
} finally {
  await browser?.close();
  await new Promise((r) => server.close(r));
}
