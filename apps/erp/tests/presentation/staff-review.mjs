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
const out = resolve(erp, '../../.local/portal-staff-phase5', phase);
await mkdir(out, { recursive: true });
if (phase === 'before')
  await readFile(
    resolve(erp, '../../.local/portal-staff-phase5/source-before/apps/erp/src/app/layout.tsx'),
  );
const fixtureBuild = await build({
  entryPoints: [resolve(erp, 'tests/presentation/staff-fixtures.ts')],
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
const entry = `import React from 'react';import{createRoot}from'react-dom/client';import{usePathname,useSearchParams}from'next/navigation';import Layout from '${resolve(erp, 'src/app/layout.tsx')}';import{WorkspaceShell}from'${resolve(erp, 'src/components/workspace-shell.tsx')}';import{DashboardWorkspace}from'${resolve(erp, 'src/components/dashboard-workspace.tsx')}';import{RegistryWorkspace}from'${resolve(erp, 'src/components/registry-workspace.tsx')}';import{AttendanceWorkspace}from'${resolve(erp, 'src/components/attendance-workspace.tsx')}';import{PayrollWorkspace}from'${resolve(erp, 'src/components/payroll-workspace.tsx')}';import{CommunicationWorkspace}from'${resolve(erp, 'src/components/communication-workspace.tsx')}';import{staffAccount,staffDay}from'${resolve(erp, 'tests/presentation/staff-fixtures.ts')}';const full=staffAccount();function Review(){const path=usePathname(),params=useSearchParams(),me={...full,actions:params.has('denied')?[]:full.actions},title=path==='/dashboard'?'Dashboard':path==='/registry'?${phase === 'before' ? "'Academic registry'" : "'My profile'"} :path==='/attendance'?${phase === 'before' ? "'Attendance and leave'" : "'My attendance and leave'"} :path==='/payroll'?${phase === 'before' ? "'Payroll, replacements and Khata'" : "'My salary and payslips'"}:${phase === 'before' ? "'Notices, notifications and support'" : "'Messages and support'"};return <Layout><title>Synthetic Staff component review</title><p style={{padding:10,background:'#fff4d6',color:'#15364A',fontSize:13,textAlign:'center'}}>SYNTHETIC STAFF REVIEW · No authenticated session or database</p><WorkspaceShell me={me} title={title} eyebrow="SYNTHETIC COMPONENT REVIEW">{path==='/dashboard'?<DashboardWorkspace roles={me.roles} actions={me.actions} userId={me.id} today={staffDay}/>:path==='/registry'?<RegistryWorkspace csrf={me.csrf} manage={false} guardian={false} rosterAllowed={false} staffPresentation/>:path==='/attendance'?<AttendanceWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} staffPresentation/>:path==='/payroll'?<PayrollWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} staffPresentation/>:<CommunicationWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} roles={me.roles}/>}</WorkspaceShell></Layout>}createRoot(document).render(<Review/>);`;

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
                  '../../.local/portal-staff-phase5/source-before',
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
                    resolve(erp, '../../.local/portal-staff-phase5/source-before.json'),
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
  scenario = 'normal';
const writes = [],
  reads = [],
  unexpected = [],
  errors = [],
  rows = [],
  defaults = [],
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
              'Synthetic validation rejection: unavailable in this review. No record was written.',
          },
        },
      });
    }
    reads.push(u.pathname + u.search);
    if (scenario === 'error' || scenario === 'denied')
      return route.fulfill({
        status: scenario === 'denied' ? 403 : 503,
        json: {
          ok: false,
          error: {
            message:
              scenario === 'denied'
                ? 'Synthetic permission denied. No private records returned.'
                : 'Synthetic source unavailable. Retry safely.',
          },
        },
      });
    if (scenario === 'loading') await new Promise((r) => setTimeout(r, 1500));
    let data;
    if (endpoint === '/api/dashboard') data = fixture.staffDashboard();
    else if (endpoint === '/api/registry/records') {
      data = fixture.staffRegistry(u.searchParams.get('kind') ?? 'Student');
      const q = u.searchParams.get('q')?.toLowerCase();
      if (q) data.rows = data.rows.filter((r) => (r.name + ' ' + r.code).toLowerCase().includes(q));
      data.total = data.rows.length;
    } else if (endpoint === '/api/registry/allocations') data = [];
    else if (endpoint === '/api/attendance/view') data = fixture.staffAttendance();
    else if (endpoint === '/api/payroll/view') data = fixture.staffPayroll();
    else if (endpoint === '/api/communications/view') data = fixture.staffMessages();
    else if (endpoint === '/api/communications/inbox') data = { unread: 0, notifications: [] };
    else {
      unexpected.push(endpoint);
      return route.abort();
    }
    if (scenario === 'empty') {
      if ('cards' in data) {
        data.cards = [];
        data.journeys = [];
        data.exceptions = [];
        data.total = 0;
      }
      if ('rows' in data) {
        data.rows = [];
        data.total = 0;
      }
      if ('employees' in data) {
        data.employees = [];
        data.leaves = [];
        data.people = [];
      }
      if ('lines' in data) data.lines = [];
      if ('notices' in data) {
        data.notices = [];
        data.tickets = [];
        data.ticketTotal = 0;
      }
    }
    if (scenario === 'long') {
      if ('rows' in data && data.rows.length)
        data.rows[0].name = 'Synthetic extended Staff name for narrow personal record review';
      if ('lines' in data && data.lines.length)
        data.lines[0].name = 'Synthetic extended Staff name for narrow payslip and amount review';
      if ('notices' in data && data.notices.length)
        data.notices[0].title =
          'Synthetic extended private staff notice title for mobile wrapping review';
    }
    return route.fulfill({ status: 200, json: { ok: true, data } });
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  async function open(name, width) {
    screen = name;
    await page.setViewportSize({ width, height: 960 });
    const path =
      name === 'dashboard'
        ? '/dashboard'
        : name === 'profile'
          ? '/registry?kind=Staff'
          : name === 'attendance' || name === 'leave'
            ? '/attendance'
            : name === 'salary'
              ? '/payroll'
              : '/communications';
    await page.goto(`http://127.0.0.1:${port}${path}`);
    if (['error', 'denied'].includes(scenario)) await page.getByRole('alert').first().waitFor();
    else if (scenario === 'loading')
      await page
        .getByRole('status')
        .filter({ hasText: /Loading/ })
        .first()
        .waitFor();
    else if (name === 'dashboard') await page.locator('.dashboard-intro').waitFor();
    else if (name === 'profile') {
      await page
        .getByRole('heading', {
          name: phase === 'before' ? 'My registry profile' : 'Profile details',
          level: 2,
          exact: true,
        })
        .waitFor();
      await expect(page.getByRole('status').filter({ hasText: /^Loading/ })).toHaveCount(0);
    } else if (name === 'salary')
      await page
        .getByRole('heading', { name: 'Approved salary status and payslips', exact: true })
        .waitFor();
    else if (name === 'messages')
      await page
        .getByRole('heading', {
          name: phase === 'before' ? 'Private notices' : 'Notices',
          exact: true,
        })
        .waitFor();
    else
      await page
        .getByRole('heading', { name: 'Leave requests and evidence', exact: true })
        .waitFor();
    if (!['error', 'denied', 'loading'].includes(scenario))
      await expect(page.getByRole('status').filter({ hasText: /^Loading/ })).toHaveCount(0);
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
  for (const name of ['dashboard', 'profile', 'attendance', 'leave', 'salary', 'messages'])
    for (const width of [320, 360, 390, 768, 1024, 1440]) {
      scenario = 'normal';
      await open(name, width);
      const row = await page.evaluate(() => ({
        width: innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
        firstTaskY: document.querySelector('.dashboard-tasks a')?.getBoundingClientRect().y ?? null,
        attendanceTaskY:
          document.querySelector('.dashboard-tasks a[href="/attendance"]')?.getBoundingClientRect()
            .y ?? null,
        salaryTaskY:
          document.querySelector('.dashboard-tasks a[href="/payroll"]')?.getBoundingClientRect()
            .y ?? null,
        firstRecordY:
          document
            .querySelector(
              '.staff-profile-record,.staff-attendance-record,article[aria-label^="Payslip"],article[aria-label="Synthetic staff notice"]',
            )
            ?.getBoundingClientRect().y ??
          document.querySelector('.registry-table tbody tr')?.getBoundingClientRect().y ??
          [...document.querySelectorAll('h2')]
            .find((e) => e.textContent === 'Teacher and staff attendance')
            ?.parentElement.querySelector('article')
            ?.getBoundingClientRect().y ??
          null,
        leaveHeadingY:
          [...document.querySelectorAll('h2')]
            .find((e) => e.textContent === 'Leave requests and evidence')
            ?.getBoundingClientRect().y ?? null,
      }));
      rows.push({ screen, ...row });
      await page.screenshot({ path: resolve(out, `${name}-${width}.png`), fullPage: true });
      if (name === 'leave') {
        await page
          .getByRole('heading', { name: 'Leave requests and evidence', exact: true })
          .scrollIntoViewIfNeeded();
        await page.screenshot({ path: resolve(out, `leave-focus-${width}.png`) });
        await page.evaluate(() => scrollTo(0, 0));
      }
      if (phase === 'after') {
        assert(row.scrollWidth <= width, JSON.stringify(row));
        await scan(`${name}-${width}`);
        const targets = await page.locator('.staff-experience').evaluateAll((roots) =>
          roots
            .flatMap((root) => [
              ...root.querySelectorAll(
                'a,button,summary,input:not([type="checkbox"]),select,textarea,label.check',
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
        assert(
          await page.evaluate(
            () =>
              document.querySelector('body > footer').getBoundingClientRect().top >=
              document.querySelector('.workspace-content').getBoundingClientRect().bottom,
          ),
        );
        if (name === 'salary') {
          const rows = fixture.staffPayroll().lines;
          for (const line of rows) {
            const article = page.getByRole('article', { name: 'Payslip ' + line._id, exact: true });
            await expect(article).toContainText('PKR 50400.00');
            await expect(article).toContainText('-PKR 100.00');
            await expect(
              article.getByRole('link', {
                name: 'Download approved payslip ' + line._id,
                exact: true,
              }),
            ).toHaveAttribute('href', '/api/payroll/payslips/' + line._id);
            await expect(article).toContainText('Payment status: ' + line.paymentStatus);
          }
        }
      }
    }
  for (const width of [390, 1440]) {
    scenario = 'normal';
    screen = 'profile';
    await page.setViewportSize({ width, height: 960 });
    await page.goto(`http://127.0.0.1:${port}/registry`);
    await page
      .getByRole('heading', {
        name: phase === 'before' ? 'My registry profile' : 'Profile details',
        level: 2,
        exact: true,
      })
      .waitFor();
    await expect(page.getByRole('status').filter({ hasText: /^Loading/ })).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    const count = await page.locator('.staff-profile-record,.registry-table tbody tr').count();
    defaults.push({ width, defaultStaffRecordCount: count });
    assert.equal(count, phase === 'before' ? 0 : 1);
    await page.screenshot({ path: resolve(out, `profile-default-${width}.png`), fullPage: true });
  }
  if (phase === 'after') {
    for (const state of ['empty', 'error', 'loading', 'long', 'denied'])
      for (const name of ['dashboard', 'profile', 'attendance', 'salary', 'messages']) {
        scenario = state;
        await open(name, 320);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.screenshot({ path: resolve(out, `${name}-${state}-320.png`), fullPage: true });
        await scan(`${name}-${state}-320`);
      }
    scenario = 'normal';
    await open('dashboard', 390);
    await page.locator('.dashboard-tasks a[href="/registry"]').focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('heading', { name: 'Profile details', level: 2, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('article', { name: 'Staff profile DEMO-STAFF-001', exact: true }),
    ).toContainText(fixture.staffPersonId);
    assert(reads.some((p) => p.includes('records?kind=Staff')));
    await page.getByLabel('Search name or identifier', { exact: true }).fill('DEMO-STAFF-001');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(page.locator('.staff-profile-record')).toHaveCount(1);
    await page.getByLabel('Search name or identifier', { exact: true }).fill('not-matching');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(page.locator('.staff-profile-record')).toHaveCount(0);
    await page.goBack();
    await expect(page.locator('.staff-profile-record')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Create record', exact: true })).toHaveCount(0);
    await open('attendance', 390);
    await page
      .getByRole('navigation', { name: 'My attendance and leave sections', exact: true })
      .getByRole('link', { name: 'Leave requests', exact: true })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Leave requests and evidence', exact: true }),
    ).toBeFocused();
    await page.screenshot({ path: resolve(out, 'leave-heading-focus-390.png') });
    await page.getByText('New leave request', { exact: true }).click();
    await page.getByRole('button', { name: 'Request leave', exact: true }).click();
    assert.equal(writes.length, 0);
    await page.getByLabel('Leave start (inclusive)', { exact: true }).fill('2026-10-29');
    await page.getByLabel('Leave end (exclusive)', { exact: true }).fill('2026-10-30');
    await page
      .getByLabel('Leave reason', { exact: true })
      .fill('Synthetic component request; never write real leave');
    await page
      .getByLabel('Synthetic leave evidence', { exact: true })
      .fill('Synthetic component evidence only');
    allowSyntheticWrite = true;
    await page.getByRole('button', { name: 'Request leave', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('No record was written');
    allowSyntheticWrite = false;
    assert.equal(writes.length, 1);
    assert.equal(writes[0].path, '/api/attendance/leaves');
    assert.deepEqual(writes[0].body, {
      personId: fixture.staffPersonId,
      start: '2026-10-29',
      end: '2026-10-30',
      reason: 'Synthetic component request; never write real leave',
      evidence: 'Synthetic component evidence only',
    });
    assert(writes[0].csrf && writes[0].idempotency);
    await page.screenshot({ path: resolve(out, 'leave-rejected-390.png'), fullPage: true });
    await open('salary', 320);
    const first = page.getByRole('article', {
      name: 'Payslip ' + fixture.staffPayroll().lines[0]._id,
      exact: true,
    });
    await first.getByText('Source references for this approved snapshot', { exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(first).toContainText(fixture.staffPayroll().lines[0].contractId);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({
      path: resolve(out, 'salary-source-references-320.png'),
      fullPage: true,
    });
    await scan('salary-source-references-320');
    await open('messages', 390);
    await expect(
      page.getByRole('heading', { name: 'Synthetic staff notice', exact: true }),
    ).toBeVisible();
    await page
      .getByRole('navigation', { name: 'Communication views' })
      .getByRole('link', { name: 'Support', exact: true })
      .click();
    const ticket = page.getByRole('article', { name: 'DEMO-CASE-STAFF-001' });
    await ticket.getByText('View ticket', { exact: true }).click();
    await expect(ticket.getByText('Assigned handler', { exact: false }).first()).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Record notice review', exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Assign private support handler', exact: true }),
    ).toHaveCount(0);
    await page.getByLabel('Synthetic ticket update DEMO-CASE-STAFF-001', { exact: true }).focus();
    assert(
      await page
        .getByLabel('Synthetic ticket update DEMO-CASE-STAFF-001', { exact: true })
        .evaluate((e) => getComputedStyle(e).outlineStyle !== 'none'),
    );
    await page.screenshot({ path: resolve(out, 'messages-reply-focus-390.png') });
    await page.getByRole('button', { name: 'Open workspace menu', exact: true }).click();
    const nav = page.getByRole('navigation', { name: 'ERP account navigation', exact: true });
    await expect(nav.locator('a[href="/communications"]')).toHaveAttribute('aria-current', 'page');
    await page.keyboard.press('Escape');
    await expect(
      page.getByRole('button', { name: 'Open workspace menu', exact: true }),
    ).toBeFocused();
    await page.getByRole('button', { name: 'Open workspace menu', exact: true }).click();
    await nav.getByRole('link', { name: 'Dashboard', exact: true }).click();
    await expect(page.locator('.dashboard-intro')).toBeVisible();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert(
      await page
        .locator('.staff-experience a')
        .first()
        .evaluate((e) => getComputedStyle(e).transitionDuration === '0s'),
    );
    scenario = 'normal';
    await page.goto(`http://127.0.0.1:${port}/payroll?denied=1`);
    await expect(
      page.getByRole('status').filter({ hasText: 'Salary and finance permissions are required.' }),
    ).toBeVisible();
    await expect(page.locator('article[aria-label^="Payslip"]')).toHaveCount(0);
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
        defaultProfileChecks: defaults,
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
