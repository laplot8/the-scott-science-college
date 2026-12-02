// Database-free rendering of real components; no authenticated ERP authority.
import { createRequire } from 'node:module';
import { writeFile, mkdir } from 'node:fs/promises';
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
const out = resolve(erp, '../../.local/portal-teacher-phase2', phase);
await mkdir(out, { recursive: true });
const fixtureBuild = await build({
  entryPoints: [resolve(erp, 'tests/presentation/teacher-fixtures.ts')],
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
const entry = `import React from 'react';import{createRoot}from'react-dom/client';import Layout from '${resolve(erp, 'src/app/layout.tsx')}';import{WorkspaceShell}from'${resolve(erp, 'src/components/workspace-shell.tsx')}';import{DashboardWorkspace}from'${resolve(erp, 'src/components/dashboard-workspace.tsx')}';import{SchedulingWorkspace}from'${resolve(erp, 'src/components/scheduling-workspace.tsx')}';import{LearningWorkspace}from'${resolve(erp, 'src/components/learning-workspace.tsx')}';import{teacherAccount,teacherReviewDay}from'${resolve(erp, 'tests/presentation/teacher-fixtures.ts')}';const me=teacherAccount(),screen=location.pathname.slice(1)||'dashboard';const title=screen==='dashboard'?'Dashboard':screen==='timetable'?'Class timetable':'Diary, homework and materials';createRoot(document).render(<Layout><title>Synthetic Teacher component review</title><p className="component-review-banner" style={{padding:10,background:'#fff4d6',color:'#15364A',fontSize:13,textAlign:'center'}}>SYNTHETIC TEACHER COMPONENT REVIEW · No authenticated session or database</p><WorkspaceShell me={me} title={title} eyebrow="SYNTHETIC COMPONENT REVIEW">{screen==='dashboard'?<DashboardWorkspace roles={me.roles} actions={me.actions} today={teacherReviewDay}/>:screen==='timetable'?<SchedulingWorkspace csrf={me.csrf} manage={false} publish={false} availability={false} teaching today={teacherReviewDay}/>:<LearningWorkspace csrf={me.csrf} actions={me.actions} userId={me.id}/>}</WorkspaceShell></Layout>);`;
const virtual = {
  'next/navigation': navigation,
  'next/link': `export default function Link({href,children,...p}){return <a href={href} {...p}>{children}</a>}`,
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
  scenario = 'normal',
  mutationTest = false,
  acceptSyntheticUnload = false;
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
      u = new URL(request.url());
    const endpoint = u.pathname.replace(/\/$/, '');
    if (u.origin !== `http://127.0.0.1:${port}`) {
      unexpected.push(u.pathname);
      return route.abort();
    }
    if (!u.pathname.startsWith('/api/')) return route.continue();
    if (request.method() !== 'GET') {
      writes.push({
        path: u.pathname,
        body: request.postDataJSON(),
        csrf: request.headers()['x-csrf-token'],
        idempotency: !!request.headers()['idempotency-key'],
      });
      if (!mutationTest) unexpected.push(u.pathname);
      return route.fulfill({
        status: 400,
        json: { ok: false, error: { message: 'Synthetic validation rejection; no data written.' } },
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
    if (endpoint === '/api/dashboard') data = fixture.teacherDashboard();
    else if (endpoint === '/api/scheduling/week')
      data = fixture.teachingWeek(u.searchParams.get('start') ?? fixture.teacherReviewDay);
    else if (endpoint === '/api/learning/view') {
      const kind = u.searchParams.get('kind');
      data = fixture.teachingLearning(
        kind === 'Diary' || kind === 'Assignment'
          ? kind
          : screen === 'diary'
            ? 'Diary'
            : screen === 'homework'
              ? 'Assignment'
              : undefined,
      );
      const q = u.searchParams.get('search');
      if (q) {
        data.items = data.items.filter((i) => i.title.toLowerCase().includes(q.toLowerCase()));
        data.total = data.items.length;
      }
    } else if (endpoint === '/api/communications/inbox') data = { unread: 0, notifications: [] };
    else {
      unexpected.push(u.pathname);
      return route.abort();
    }
    if (scenario === 'empty') {
      if ('rows' in data) data.rows = [];
      if ('cards' in data) {
        data.cards = [];
        data.journeys = [];
        data.exceptions = [];
        data.total = 0;
      }
      if ('items' in data) {
        data.items = [];
        data.lessons = [];
        data.diaryGroups = [];
        data.total = 0;
        data.widgets = { today: 0, tomorrow: 0, deadlines: [] };
      }
    }
    if (scenario === 'long') {
      if ('rows' in data)
        data.rows[0].subjectName =
          'Synthetic advanced scientific inquiry, experimental reasoning and interdisciplinary analysis';
      if ('items' in data && data.items.length) {
        data.items[0].title =
          'Synthetic extended teaching record title with long class and subject names for reflow review';
        data.items[0].subjectName =
          'Synthetic scientific inquiry and advanced interdisciplinary reasoning';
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
    await page.goto(`http://127.0.0.1:${port}/${name}`);
    if (scenario === 'error') {
      await page.getByRole('alert').first().waitFor();
    } else if (scenario === 'loading') {
      await page
        .getByRole('status')
        .filter({ hasText: /Loading/ })
        .first()
        .waitFor();
    } else {
      if (name === 'dashboard')
        await page.getByRole('heading', { name: 'Teacher overview', exact: true }).waitFor();
      else if (name === 'timetable')
        await page
          .getByRole('button', { name: 'Show list', exact: true })
          .waitFor({ state: 'visible' });
      else
        await page.getByRole('heading', { name: 'Subject diary and work', exact: true }).waitFor();
    }
    await page.evaluate(() => document.fonts.ready);
  }
  for (const name of ['dashboard', 'timetable', 'diary', 'homework'])
    for (const width of [320, 360, 390, 768, 1024, 1440]) {
      await open(name, width);
      if (name === 'timetable')
        await expect(page.getByRole('button', { name: 'Show list', exact: true })).toBeEnabled();
      if (phase === 'after' && name === 'dashboard')
        await page
          .getByRole('heading', { name: 'Published teaching context', exact: true })
          .waitFor();
      const row = await page.evaluate(() => ({
        width: innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
      }));
      rows.push({ screen: name, ...row });
      await page.screenshot({ path: resolve(out, `${name}-${width}.png`), fullPage: true });
      if (phase === 'after') {
        assert(row.scrollWidth <= width);
        const targets = await page
          .locator(
            '.teacher-experience :is(button, input:not([type=hidden]), select, summary, .teaching-source-link)',
          )
          .evaluateAll((elements) =>
            elements
              .filter((e) => e.getBoundingClientRect().height > 0)
              .map((e) => ({
                label:
                  e.getAttribute('aria-label') || e.getAttribute('name') || e.textContent.trim(),
                height: e.getBoundingClientRect().height,
                width: e.getBoundingClientRect().width,
              })),
          );
        assert(
          targets.every((t) => t.height >= 44 && t.width >= 44),
          JSON.stringify(targets.filter((t) => t.height < 44 || t.width < 44)),
        );
        row.minimumInteractiveHeight = Math.min(...targets.map((t) => t.height));
        await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
        const result = await page.evaluate(() =>
          window.axe.run(document, {
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
          }),
        );
        axe.push({ screen: name, width, ids: result.violations.map((v) => v.id) });
        assert.deepEqual(result.violations, []);
      }
    }
  if (phase === 'after') {
    scenario = 'normal';
    await open('timetable', 390);
    await page.getByRole('button', { name: 'Show list', exact: true }).click();
    await expect(page.getByRole('table')).toBeVisible();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: resolve(out, 'timetable-list-390.png'), fullPage: true });
    const scrollRegion = page.getByRole('region', {
      name: 'Authorized weekly lessons; scroll horizontally',
      exact: true,
    });
    await scrollRegion.focus();
    await expect(scrollRegion).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => scrollRegion.evaluate((e) => e.scrollLeft)).toBeGreaterThan(0);
    assert(await scrollRegion.evaluate((e) => getComputedStyle(e).outlineStyle !== 'none'));
    await page.screenshot({ path: resolve(out, 'timetable-focus-390.png'), fullPage: true });
    await page.getByRole('button', { name: 'Next week', exact: true }).click();
    await expect.poll(() => reads.some((p) => p.includes('start=2026-11-04'))).toBe(true);
    await page.getByRole('button', { name: 'Open workspace menu', exact: true }).click();
    await page.keyboard.press('Escape');
    await expect(
      page.getByRole('button', { name: 'Open workspace menu', exact: true }),
    ).toBeFocused();
    for (const state of ['empty', 'error', 'loading', 'long'])
      for (const name of ['dashboard', 'timetable', 'homework']) {
        scenario = state;
        await open(name, 320);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.screenshot({ path: resolve(out, `${name}-${state}-320.png`), fullPage: true });
      }
    scenario = 'normal';
    await open('homework', 390);
    await page.getByLabel('Search your learning records', { exact: true }).fill('nothing-matches');
    await page.getByRole('button', { name: 'Apply learning filters', exact: true }).click();
    await expect(
      page.getByText('No learning records match these filters.', { exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'All authorized work', exact: true }).click();
    await expect(
      page.getByRole('article', { name: 'Synthetic homework: explain your method', exact: true }),
    ).toBeVisible();
    const draft = page.getByRole('article', {
      name: 'Synthetic homework: explain your method',
      exact: true,
    });
    await draft.getByText('Edit current draft', { exact: true }).click();
    await expect(draft.getByLabel('Revised learning title', { exact: true })).toHaveValue(
      'Synthetic homework: explain your method',
    );
    await draft.getByText('Edit current draft', { exact: true }).click();
    await page
      .getByLabel('Learning lesson', { exact: true })
      .selectOption('00000000-0000-4000-8000-000000000001');
    await page.getByLabel('Learning type', { exact: true }).selectOption('Assignment');
    await page
      .getByLabel('Learning title', { exact: true })
      .fill('Synthetic component form contract');
    await page
      .getByLabel('Learning content', { exact: true })
      .fill('Synthetic component submission shape; never persisted.');
    await page.getByText('Schedule visibility', { exact: true }).click();
    await page.getByLabel('Publish time (Pakistan)', { exact: true }).fill('2026-10-28T08:00');
    await page
      .getByLabel('Assignment deadline (Pakistan)', { exact: true })
      .fill('2026-10-30T15:00');
    await page
      .getByLabel('Creation reason', { exact: true })
      .fill('Synthetic presentation contract review');
    mutationTest = true;
    await page.getByRole('button', { name: 'Save learning draft', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Synthetic validation rejection');
    mutationTest = false;
    assert.equal(writes.length, 1);
    assert.equal(writes[0].path, '/api/learning/items');
    assert.equal(writes[0].body.publishAt, '2026-10-28T03:00:00.000Z');
    assert.equal(writes[0].body.dueAt, '2026-10-30T10:00:00.000Z');
    assert.equal(writes[0].body.kind, 'Assignment');
    assert(writes[0].csrf && writes[0].idempotency);
    // Discard only synthetic component inputs after proving the rejected request contract.
    acceptSyntheticUnload = true;
    await open('homework', 390);
    await page.getByLabel('Learning title', { exact: true }).focus();
    await expect(page.getByLabel('Learning title', { exact: true })).toBeFocused();
    assert(
      await page
        .getByLabel('Learning title', { exact: true })
        .evaluate((e) => getComputedStyle(e).outlineStyle !== 'none'),
    );
    await page.screenshot({ path: resolve(out, 'homework-focus-390.png'), fullPage: true });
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
        screenRows: rows,
        axe,
        unexpectedNetworkRequests: unexpected,
        pageErrors: errors,
        syntheticRejectedMutationCount: writes.length,
        apiReads: reads,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(
    JSON.stringify({
      phase,
      screens: 4,
      widthCases: rows.length,
      axeScans: axe.length,
      unexpectedRequests: unexpected.length,
      pageErrors: errors.length,
      databaseConnected: false,
      authenticatedAcceptance: false,
    }),
  );
} finally {
  await browser?.close();
  await new Promise((r) => server.close(r));
}
