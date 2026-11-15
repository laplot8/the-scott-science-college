// Database-free rendering of real components; no authenticated ERP authority.
import { createRequire } from 'node:module';
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { dirname, resolve, basename, extname, sep } from 'node:path';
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
const evidenceIndex = process.argv.indexOf('--evidence');
const out =
  evidenceIndex < 0
    ? resolve(erp, '../../.local/portal-final-phase6', phase)
    : resolve(erp, '../..', process.argv[evidenceIndex + 1]);
assert(out.startsWith(resolve(erp, '../../.local') + sep));
await mkdir(out, { recursive: evidenceIndex < 0 });
if (phase === 'before')
  await readFile(
    resolve(
      erp,
      '../../.local/portal-final-phase6/source-before/apps/erp/src/components/workspace-navigation.tsx',
    ),
  );
const fixtureBuild = await build({
  stdin: {
    contents: `export * from '${resolve(erp, 'tests/presentation/fixtures.ts')}'; export * from '${resolve(erp, 'tests/presentation/teacher-fixtures.ts')}'; export * from '${resolve(erp, 'tests/presentation/simple-fixtures.ts')}'; export * from '${resolve(erp, 'tests/presentation/student-fixtures.ts')}'; export * from '${resolve(erp, 'tests/presentation/clerk-fixtures.ts')}'; export * from '${resolve(erp, 'tests/presentation/staff-fixtures.ts')}';`,
    resolveDir: erp,
    loader: 'ts',
  },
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
const entry = `import React from 'react';import{createRoot}from'react-dom/client';import{usePathname}from'next/navigation';import Layout from '${resolve(erp, 'src/app/layout.tsx')}';import{WorkspaceShell}from'${resolve(erp, 'src/components/workspace-shell.tsx')}';import{DashboardWorkspace}from'${resolve(erp, 'src/components/dashboard-workspace.tsx')}';import{teacherReviewDay}from'${resolve(erp, 'tests/presentation/teacher-fixtures.ts')}';import{reviewRoles}from'${resolve(erp, 'tests/presentation/fixtures.ts')}';import{simpleAccount}from'${resolve(erp, 'tests/presentation/simple-fixtures.ts')}';import{studentAccount}from'${resolve(erp, 'tests/presentation/student-fixtures.ts')}';import{clerkAccount}from'${resolve(erp, 'tests/presentation/clerk-fixtures.ts')}';import{staffAccount}from'${resolve(erp, 'tests/presentation/staff-fixtures.ts')}';const params=new URLSearchParams(location.search),role=reviewRoles.find(r=>r===params.get('role'))??'Principal',me=role==='Student'?studentAccount():role==='Clerk'?clerkAccount():role==='Staff'?staffAccount():simpleAccount(role);if(params.get('long'))me.displayName='Synthetic component account with an intentionally extended display name for narrow reflow';function Review(){const path=usePathname(),isDashboard=path==='/dashboard';return <Layout><title>Synthetic Phase 6 cross-role review</title><p className="component-review-banner" style={{padding:10,background:'#fff4d6',color:'#15364A',fontSize:13,textAlign:'center'}}>SYNTHETIC CROSS-ROLE REVIEW · No authenticated session or database</p><WorkspaceShell me={me} title={isDashboard?'Dashboard':'Synthetic navigation target'} eyebrow="SYNTHETIC COMPONENT REVIEW">{isDashboard?<DashboardWorkspace roles={me.roles} actions={me.actions} userId={me.id} today={teacherReviewDay}/>:<p>Synthetic navigation target only: {path}. This harness does not render or authorize a real module.</p>}</WorkspaceShell></Layout>}createRoot(document).render(<Review/>);`;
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
                  '../../.local/portal-final-phase6/source-before',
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
                    resolve(erp, '../../.local/portal-final-phase6/source-before.json'),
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
  role = 'Principal',
  scenario = 'normal';
const reads = [],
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
      unexpected.push(u.pathname);
      return route.abort();
    }
    reads.push(u.pathname + u.search);
    if (scenario === 'error')
      return route.fulfill({
        status: 503,
        json: { ok: false, error: { message: 'Synthetic source unavailable. Retry safely.' } },
      });
    if (scenario === 'loading') await new Promise((r) => setTimeout(r, 1500));
    let data;
    if (endpoint === '/api/dashboard')
      data =
        role === 'Teacher'
          ? fixture.teacherDashboard()
          : role === 'Student'
            ? fixture.studentDashboard()
            : role === 'Clerk'
              ? fixture.clerkDashboard()
              : role === 'Staff'
                ? fixture.staffDashboard()
                : fixture.simpleOverview(role);
    else if (endpoint === '/api/scheduling/week')
      data = role === 'Student' ? fixture.studentWeek() : fixture.teachingWeek();
    else if (endpoint === '/api/learning/view')
      data = role === 'Student' ? fixture.studentLearning('Draft') : fixture.simpleLearning();
    else if (endpoint === '/api/communications/inbox') data = { unread: 0, notifications: [] };
    else {
      unexpected.push(u.pathname);
      return route.abort();
    }
    if (scenario === 'empty' && 'cards' in data) {
      data.cards = [];
      data.journeys = [];
      data.exceptions = [];
      data.total = 0;
    }
    if (scenario === 'long' && 'cards' in data)
      data.cards[0].label =
        'Synthetic unusually long academic task and source context for reflow review';
    return route.fulfill({ status: 200, json: { ok: true, data } });
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  const nav = () => page.getByRole('navigation', { name: 'ERP account navigation', exact: true });
  async function open(selected, width = 390) {
    role = selected;
    await page.setViewportSize({ width, height: 960 });
    await page.goto(
      `http://127.0.0.1:${port}/dashboard?role=${role}${scenario === 'long' ? '&long=true' : ''}`,
    );
    if (scenario === 'error') await page.getByRole('alert').first().waitFor();
    else if (scenario === 'loading')
      await page
        .getByRole('status')
        .filter({ hasText: /Loading/ })
        .first()
        .waitFor();
    else
      await page
        .getByRole('heading', {
          name:
            role === 'Clerk'
              ? 'My office dashboard'
              : role === 'Student'
                ? 'My student dashboard'
                : `${role} overview`,
          exact: true,
        })
        .waitFor();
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
  for (const selected of fixture.reviewRoles) {
    for (const width of [320, 360, 390, 768, 1024, 1440]) {
      scenario = 'normal';
      await open(selected, width);
      if (selected === 'Teacher')
        await page
          .getByRole('heading', { name: 'Published teaching context', exact: true })
          .waitFor();
      const row = await page.evaluate(() => ({
        width: innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
        firstMainActionY: document.querySelector('.workspace-body a[href]').getBoundingClientRect()
          .y,
        firstMetricY:
          [...document.querySelectorAll('.summary')]
            .find((el) => el.checkVisibility())
            ?.getBoundingClientRect().y ?? null,
        visibleSummaryCount: [...document.querySelectorAll('.summary')].filter((el) =>
          el.checkVisibility(),
        ).length,
        firstDailyTaskY: document.querySelector('.dashboard-tasks a[href]').getBoundingClientRect()
          .y,
        dailyTaskHrefs: [...document.querySelectorAll('.dashboard-tasks a[href]')].map((e) =>
          e.getAttribute('href'),
        ),
        dailyTaskPositions: [...document.querySelectorAll('.dashboard-tasks a[href]')].map((e) => ({
          href: e.getAttribute('href'),
          y: e.getBoundingClientRect().y,
        })),
        teachingContextY:
          document.querySelector('.teacher-source-overview')?.getBoundingClientRect().y ?? null,
      }));
      if (phase === 'after' && selected === 'Principal') {
        const summaries = page.locator('.principal-detail-group > summary');
        for (const summary of await summaries.all()) await summary.click();
        row.expanded = await page.evaluate(() => ({
          height: document.documentElement.scrollHeight,
          firstMetricY: document.querySelector('.summary')?.getBoundingClientRect().y ?? null,
          visibleSummaryCount: [...document.querySelectorAll('.summary')].filter((el) =>
            el.checkVisibility(),
          ).length,
        }));
        for (const summary of await summaries.all()) await summary.click();
      }
      rows.push({ role: selected, ...row });
      assert(row.scrollWidth <= width);
      assert.equal(new Set(row.dailyTaskHrefs).size, row.dailyTaskHrefs.length);
      if (phase === 'after' && selected === 'Teacher') {
        assert(
          row.firstDailyTaskY < 960,
          'Teacher tasks must be discoverable in the first review viewport',
        );
        assert(row.firstDailyTaskY < row.teachingContextY);
      }
      await page.screenshot({
        path: resolve(out, `${selected.toLowerCase()}-${width}.png`),
        fullPage: true,
      });
      if (phase === 'after') await scan(`${selected}-${width}`);
    }
    await open(selected, 390);
    await page.getByRole('button', { name: 'Open workspace menu', exact: true }).click();
    await page.screenshot({
      path: resolve(out, `${selected.toLowerCase()}-drawer-collapsed-390.png`),
      fullPage: false,
    });
    if (phase === 'after') {
      await scan(`${selected}-drawer-collapsed`);
      const details = nav().locator('details');
      assert((await details.count()) > 0);
      await expect(details.locator(':scope[open]')).toHaveCount(0);
      const first = details.first().locator('summary');
      await first.focus();
      await first.press('Enter');
      await expect(first).toHaveAttribute('aria-expanded', 'true');
      await expect(first).toBeFocused();
      await page.screenshot({
        path: resolve(out, `${selected.toLowerCase()}-drawer-expanded-390.png`),
        fullPage: false,
      });
      await scan(`${selected}-drawer-expanded`);
      if ((await details.count()) > 1) {
        await details.nth(1).locator('summary').click();
        await expect(details.locator(':scope[open]')).toHaveCount(1);
        await expect(first).toHaveAttribute('aria-expanded', 'false');
        await details.nth(1).locator('summary').click();
        await first.click();
      }
      await first.press('Space');
      await expect(first).toHaveAttribute('aria-expanded', 'false');
      await expect(first).toBeFocused();
      const expected = await nav()
        .locator('a[href]')
        .evaluateAll((es) => es.map((e) => e.getAttribute('href')));
      assert.equal(new Set(expected).size, expected.length);
      for (const href of expected) {
        const link = nav().locator(`a[href="${href}"]`);
        const parent = link.locator('xpath=ancestor::details');
        if (await parent.count()) {
          await parent.locator('summary').click();
          await expect(link).toBeVisible();
          await parent.locator('summary').click();
        } else await expect(link).toBeVisible();
      }
      const targets = await nav()
        .locator('summary, a[href]')
        .evaluateAll((es) =>
          es
            .filter((e) => e.getClientRects().length)
            .map((e) => ({
              w: e.getBoundingClientRect().width,
              h: e.getBoundingClientRect().height,
            })),
        );
      assert(targets.every((t) => t.w >= 44 && t.h >= 44));
      const critical =
        selected === 'Principal'
          ? ['/registry', '/attendance', '/fees', '/assessments', '/reports']
          : selected === 'Teacher'
            ? ['/timetable', '/learning', '/attendance', '/assessments']
            : selected === 'Student'
              ? ['/timetable', '/learning', '/assessments']
              : selected === 'Clerk'
                ? ['/registry', '/fees']
                : ['/registry', '/attendance', '/payroll', '/communications'];
      for (const href of critical) {
        await expect(nav().locator(`a[href="${href}"]`)).toHaveCount(1);
      }
      const href = critical[0],
        link = nav().locator(`a[href="${href}"]`),
        parent = link.locator('xpath=ancestor::details');
      if (await parent.count()) await parent.locator('summary').click();
      await link.click();
      await expect(
        page.getByRole('dialog', { name: 'Workspace navigation', exact: true }),
      ).not.toBeVisible();
      await expect.poll(() => new URL(page.url()).pathname).toBe(href);
      await page.getByRole('button', { name: 'Open workspace menu', exact: true }).click();
      await expect(nav().locator(`a[href="${href}"]`)).toHaveAttribute('aria-current', 'page');
      await expect(nav().locator(`a[href="${href}"]`)).toBeVisible();
      if (await parent.count()) {
        await expect(parent).toHaveAttribute('open', '');
      }
      await page.keyboard.press('Escape');
      await page.goBack();
      await page.getByRole('button', { name: 'Open workspace menu', exact: true }).click();
      await expect(nav().locator('a[href="/dashboard"]')).toHaveAttribute('aria-current', 'page');
      // Back returns to the manually opened category from the prior Dashboard view.
      await expect(nav().locator('details[open]')).toHaveCount(1);
      await expect(nav().locator(`a[href="${href}"]`)).toBeVisible();
      await page.keyboard.press('Escape');
      await page.goForward();
      await page.getByRole('button', { name: 'Open workspace menu', exact: true }).click();
      await expect(nav().locator(`a[href="${href}"]`)).toHaveAttribute('aria-current', 'page');
      await expect(nav().locator(`a[href="${href}"]`)).toBeVisible();

      await page.keyboard.press('Escape');
      await expect(
        page.getByRole('button', { name: 'Open workspace menu', exact: true }),
      ).toBeFocused();
    } else await page.keyboard.press('Escape');
  }
  if (phase === 'after') {
    for (const state of ['empty', 'error', 'loading', 'long']) {
      scenario = state;
      await open('Principal', 320);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: resolve(out, `state-${state}-320.png`), fullPage: true });
    }
    for (const selected of fixture.reviewRoles) {
      scenario = 'normal';
      await open(selected, 390);
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%';
      });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await scan(`${selected}-text200`);
      await page.screenshot({
        path: resolve(out, `${selected.toLowerCase()}-text200-390.png`),
        fullPage: true,
      });
    }
    scenario = 'normal';
    await open('Principal', 320);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.getByRole('button', { name: 'Open workspace menu', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Workspace navigation', exact: true });
    await nav().locator('details').first().locator('summary').click();
    await dialog.getByRole('button', { name: 'Sign out', exact: true }).scrollIntoViewIfNeeded();
    assert(
      await dialog.evaluate(
        (e) =>
          e.scrollHeight > e.clientHeight ||
          [...e.querySelectorAll('*')].some(
            (n) => n.scrollHeight > n.clientHeight && getComputedStyle(n).overflowY === 'auto',
          ),
      ),
    );
    await page.screenshot({ path: resolve(out, 'drawer-scroll-320.png'), fullPage: false });
    await page.keyboard.press('Escape');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 960 });
    assert(
      await nav()
        .locator('a')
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
        unexpectedNetworkRequests: unexpected,
        pageErrors: errors,
        apiReads: reads,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(
    JSON.stringify({
      phase,
      roleWidthCases: rows.length,
      axeScans: axe.length,
      unexpectedNetworkRequests: unexpected.length,
      pageErrors: errors.length,
      databaseConnected: false,
    }),
  );
} finally {
  await browser?.close();
  await new Promise((r) => server.close(r));
}
