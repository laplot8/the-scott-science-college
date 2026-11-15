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
const out = resolve(erp, '../../.local/portal-clerk-phase4', phase);
await mkdir(out, { recursive: true });
if (phase === 'before')
  await readFile(
    resolve(erp, '../../.local/portal-clerk-phase4/source-before/apps/erp/src/app/layout.tsx'),
  );
const fixtureBuild = await build({
  entryPoints: [resolve(erp, 'tests/presentation/clerk-fixtures.ts')],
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
const entry = `import React from 'react';import{createRoot}from'react-dom/client';import{usePathname,useSearchParams}from'next/navigation';import Layout from '${resolve(erp, 'src/app/layout.tsx')}';import{WorkspaceShell}from'${resolve(erp, 'src/components/workspace-shell.tsx')}';import{DashboardWorkspace}from'${resolve(erp, 'src/components/dashboard-workspace.tsx')}';import{RegistryWorkspace}from'${resolve(erp, 'src/components/registry-workspace.tsx')}';import{FeeWorkspace}from'${resolve(erp, 'src/components/fee-workspace.tsx')}';import{clerkAccount,clerkDay}from'${resolve(erp, 'tests/presentation/clerk-fixtures.ts')}';const full=clerkAccount();function Review(){const path=usePathname(),params=useSearchParams(),denied=params.has('denied'),me={...full,actions:denied?[]:full.actions},title=path==='/dashboard'?'Dashboard':path==='/registry'?'Academic registry':'Fees and student accounts';return <Layout><title>Synthetic Clerk component review</title><p style={{padding:10,background:'#fff4d6',color:'#15364A',fontSize:13,textAlign:'center'}}>SYNTHETIC CLERK REVIEW · No authenticated session or database</p><WorkspaceShell me={me} title={title} eyebrow="SYNTHETIC COMPONENT REVIEW">{path==='/dashboard'?<DashboardWorkspace roles={me.roles} actions={me.actions} userId={me.id} today={clerkDay}/>:path==='/registry'?<RegistryWorkspace csrf={me.csrf} manage={!denied} guardian={false} rosterAllowed={false} officePresentation/>:<FeeWorkspace csrf={me.csrf} actions={me.actions} userId={me.id} officePresentation/>}</WorkspaceShell></Layout>}createRoot(document).render(<Review/>);`;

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
                  '../../.local/portal-clerk-phase4/source-before',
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
                    resolve(erp, '../../.local/portal-clerk-phase4/source-before.json'),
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
              'Synthetic financial validation rejection: allocations do not match. No money recorded.',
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
    if (endpoint === '/api/dashboard') data = fixture.clerkDashboard();
    else if (endpoint === '/api/registry/records') {
      data = fixture.clerkRegistry(u.searchParams.get('kind') ?? 'Student');
      if (u.searchParams.get('limit') !== '50') {
        const q = u.searchParams.get('q')?.toLowerCase();
        if (q)
          data.rows = data.rows.filter((r) => (r.name + ' ' + r.code).toLowerCase().includes(q));
        data.total = data.rows.length;
        if (scenario === 'many') {
          const sample = data.rows[0];
          data.rows = Array.from({ length: 21 }, (_, i) => ({
            ...sample,
            id: `synthetic-page-${i}`,
            code: `DEMO-PAGE-${i + 1}`,
          }));
          data.total = 21;
          data.page = Number(u.searchParams.get('page') ?? 1);
          data.rows = data.rows.slice((data.page - 1) * 20, data.page * 20);
        }
      }
    } else if (endpoint === '/api/registry/account-choices') data = fixture.clerkAccountChoices();
    else if (endpoint === '/api/registry/allocations') data = [];
    else if (endpoint.startsWith('/api/registry/revisions/'))
      data = [
        {
          reason: 'Synthetic retained history only',
          before: { name: 'Synthetic prior name' },
          after: { name: 'Synthetic Alex Example' },
        },
      ];
    else if (endpoint === '/api/fees/view') {
      data = fixture.clerkFees();
      const search = u.searchParams.get('studentSearch')?.toLowerCase();
      const id = u.searchParams.get('studentId');
      if (search || id) {
        data.accounts = data.accounts.filter((a) =>
          id ? a.studentId === id : (a.name + ' ' + a.studentId).toLowerCase().includes(search),
        );
        data.students = data.students.filter((s) =>
          data.accounts.some((a) => a.studentId === s.id),
        );
        data.catalog.students.total = data.students.length;
      }
    } else if (endpoint === '/api/communications/inbox') data = { unread: 0, notifications: [] };
    else {
      unexpected.push(u.pathname);
      return route.abort();
    }
    if (scenario === 'empty') {
      if ('rows' in data) {
        data.rows = [];
        data.total = 0;
      }
      if ('accounts' in data) {
        data.accounts = [];
        data.students = [];
        data.approvals = [];
        data.catalog.students.total = 0;
        Object.keys(data.totals).forEach((k) => (data.totals[k] = '0'));
      }
    }
    if (scenario === 'long') {
      if ('rows' in data && data.rows.length)
        data.rows[0].name =
          'Synthetic extended compound student name for narrow office record identification';
      if ('accounts' in data && data.accounts.length) {
        data.accounts[0].name =
          'Synthetic extended compound student name for narrow office record identification';
        data.accounts[0].receipts[0].number = 'DEMO-RECEIPT-EXTENDED-REFERENCE-000000000001';
      }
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
        : name === 'registry' || name === 'record'
          ? '/registry'
          : '/fees';
    await page.goto(`http://127.0.0.1:${port}${path}`);
    if (scenario === 'error' || scenario === 'denied')
      await page.getByRole('alert').first().waitFor();
    else if (scenario === 'loading')
      await page
        .getByRole('status')
        .filter({ hasText: /Loading/ })
        .first()
        .waitFor();
    else if (name === 'dashboard') await page.locator('.dashboard-intro').waitFor();
    else if (name === 'registry' || name === 'record') {
      await expect(
        page.getByRole('status').filter({ hasText: /Loading authorized records/ }),
      ).toHaveCount(0);
      await page.getByRole('heading', { name: 'Registry records', exact: true }).waitFor();
      if (name === 'record') {
        await page.getByRole('button', { name: 'Edit DEMO-STUDENT-001', exact: true }).click();
        await page.getByRole('heading', { name: 'Edit DEMO-STUDENT-001', exact: true }).waitFor();
        await page.evaluate(() => scrollTo(0, 0));
      }
    } else {
      await page
        .getByRole('heading', { name: 'Student ledgers and receipts', exact: true })
        .waitFor();
    }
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
  for (const name of ['dashboard', 'registry', 'record', 'fees', 'receipts'])
    for (const width of [320, 360, 390, 768, 1024, 1440]) {
      scenario = 'normal';
      await open(name, width);
      const row = await page.evaluate(() => ({
        width: innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
        firstTaskY: document.querySelector('.dashboard-tasks a')?.getBoundingClientRect().y ?? null,
        registryTaskY:
          document.querySelector('.dashboard-tasks a[href="/registry"]')?.getBoundingClientRect()
            .y ?? null,
        feesTaskY:
          document.querySelector('.dashboard-tasks a[href="/fees"]')?.getBoundingClientRect().y ??
          null,
        firstLedgerY:
          document.querySelector('.clerk-ledger')?.getBoundingClientRect().y ??
          [...document.querySelectorAll('article')]
            .find((e) => e.getAttribute('aria-label')?.startsWith('Fee ledger '))
            ?.getBoundingClientRect().y ??
          null,
        firstReceiptY:
          document.querySelector('a[href$="/receipt"]')?.getBoundingClientRect().y ?? null,
        firstSearchY:
          document.querySelector('input[type="search"]')?.getBoundingClientRect().y ?? null,
      }));
      rows.push({ screen, ...row });
      if (name === 'receipts') {
        const a = page.getByRole('article', {
          name: 'Fee ledger ' + fixture.clerkStudentId,
          exact: true,
        });
        await a
          .getByRole('link', { name: 'Download DEMO-RCPT-0001', exact: true })
          .scrollIntoViewIfNeeded();
        await page.screenshot({ path: resolve(out, `receipts-focus-${width}.png`) });
        await page.evaluate(() => scrollTo(0, 0));
      }
      await page.screenshot({ path: resolve(out, `${name}-${width}.png`), fullPage: true });
      if (phase === 'after') {
        assert(row.scrollWidth <= width, JSON.stringify(row));
        await scan(`${name}-${width}`);
        const targets = await page.locator('.clerk-experience').evaluateAll((roots) =>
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
        if (name === 'fees' || name === 'receipts') {
          const account = fixture.clerkFees().accounts[0],
            ledger = page.getByRole('article', {
              name: 'Fee ledger ' + account.studentId,
              exact: true,
            });
          await expect(ledger).toContainText('Outstanding PKR 600.00 · overdue PKR 600.00');
          await expect(
            ledger.getByRole('link', { name: 'Download DEMO-RCPT-0001', exact: true }),
          ).toHaveAttribute('href', '/api/fees/00000000-0000-4000-8000-000000000161/receipt');
          await expect(ledger).toContainText('Refunded / reversed');
          for (const key of Object.keys(fixture.clerkFees().totals)) {
            const amount = fixture.clerkFees().totals[key];
            const formatted =
              'PKR ' +
              BigInt(amount) / 100n +
              '.' +
              (BigInt(amount) % 100n).toString().padStart(2, '0');
            await expect(
              page
                .locator('.clerk-fees > .summary-grid dd')
                .filter({ hasText: new RegExp('^' + formatted.replace('.', '\\.') + '$') }),
            ).not.toHaveCount(0);
          }
        }
      }
    }
  if (phase === 'after') {
    for (const state of ['empty', 'error', 'loading', 'long', 'denied'])
      for (const name of ['dashboard', 'registry', 'fees']) {
        scenario = state;
        await open(name, 320);
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.screenshot({ path: resolve(out, `${name}-${state}-320.png`), fullPage: true });
        await scan(`${name}-${state}-320`);
      }
    scenario = 'normal';
    await open('dashboard', 390);
    const task = page.locator('.dashboard-tasks a[href="/registry"]');
    await task.focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('heading', { name: 'Registry records', exact: true }),
    ).toBeVisible();
    await page.getByLabel('Search name or identifier', { exact: true }).fill('DEMO-STUDENT-001');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Edit DEMO-STUDENT-001', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Edit DEMO-STUDENT-002', exact: true }),
    ).toHaveCount(0);
    assert(reads.some((p) => p.includes('q=DEMO-STUDENT-001')));
    await page.getByRole('button', { name: 'Edit DEMO-STUDENT-001', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Edit DEMO-STUDENT-001', exact: true }),
    ).toBeFocused();
    await expect(
      page.getByRole('complementary', { name: 'Selected authorized registry record', exact: true }),
    ).toContainText(fixture.clerkStudentId);
    await expect(page.getByLabel('Institutional identifier (DEMO-)', { exact: true })).toHaveValue(
      'DEMO-STUDENT-001',
    );
    await expect(
      page.getByLabel('Institutional identifier (DEMO-)', { exact: true }),
    ).toHaveAttribute('readonly', '');
    await page.screenshot({ path: resolve(out, 'record-selected-focus-390.png') });
    await page.getByRole('button', { name: 'Cancel edit', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Create student', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'History DEMO-STUDENT-001', exact: true }).click();
    await expect(page.getByText('Protected before/after history', { exact: true })).toBeVisible();
    await page.getByLabel('Search name or identifier', { exact: true }).fill('not-matching');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(
      page.getByText('No authorized records match. No data has been invented.', { exact: true }),
    ).toBeVisible();
    scenario = 'many';
    await open('registry', 390);
    await page.getByRole('button', { name: 'Next page', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Edit DEMO-PAGE-21', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Previous page', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Edit DEMO-PAGE-1', exact: true })).toBeVisible();
    scenario = 'normal';
    await open('fees', 390);
    await page
      .getByLabel('Search fee student name, code or ID', { exact: true })
      .fill(fixture.clerkStudentId);
    await page.getByRole('button', { name: 'Apply due filters', exact: true }).click();
    await expect(
      page.getByRole('article', { name: 'Fee ledger ' + fixture.clerkStudentId, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('article', { name: 'Fee ledger ' + fixture.clerkOtherId, exact: true }),
    ).toHaveCount(0);
    assert(reads.some((p) => p.includes('studentSearch=' + fixture.clerkStudentId)));
    await page
      .getByLabel('Fee account filter', { exact: true })
      .selectOption(fixture.clerkStudentId);
    await page.getByRole('button', { name: 'Apply due filters', exact: true }).click();
    assert(reads.some((p) => p.includes('studentId=' + fixture.clerkStudentId)));
    for (const width of [390, 1440]) {
      await open('fees', width);
      const ledger = page.getByRole('article', {
        name: 'Fee ledger ' + fixture.clerkStudentId,
        exact: true,
      });
      await ledger
        .getByRole('navigation', {
          name: 'Fee account sections ' + fixture.clerkStudentId,
          exact: true,
        })
        .getByRole('link', { name: 'Receipts', exact: true })
        .click();
      await expect(
        page.getByRole('heading', { name: 'Payment receipts', exact: true }).first(),
      ).toBeFocused();
      await ledger.getByText('Record payment with exact allocations', { exact: true }).click();
      await ledger
        .getByLabel('Payment date ' + fixture.clerkStudentId, { exact: true })
        .fill('2026-10-28');
      await ledger
        .getByLabel('Payment DEMO reference ' + fixture.clerkStudentId, { exact: true })
        .fill('DEMO-REVIEW-ONLY');
      await ledger
        .getByLabel('Payment PKR ' + fixture.clerkStudentId, { exact: true })
        .fill('400.01');
      await ledger
        .getByLabel('Charge UUID | PKR amount per line ' + fixture.clerkStudentId, { exact: true })
        .fill(fixture.clerkChargeId + ' | 400.01');
      await ledger
        .getByLabel('Payment reason ' + fixture.clerkStudentId, { exact: true })
        .fill('Synthetic component review; never record real money');
      const trigger = ledger.getByRole('button', {
        name: 'Record payment and receipt',
        exact: true,
      });
      await trigger.click();
      const dialog = page.getByRole('dialog', {
        name: 'Review Record payment and receipt',
        exact: true,
      });
      await expect(dialog.getByRole('button', { name: 'Keep editing', exact: true })).toBeFocused();
      await expect(dialog).toContainText('400.01');
      await page.keyboard.press('Shift+Tab');
      await expect(
        dialog.getByRole('button', { name: 'Confirm Record payment and receipt', exact: true }),
      ).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(dialog.getByRole('button', { name: 'Keep editing', exact: true })).toBeFocused();
      await page.screenshot({ path: resolve(out, `payment-confirmation-${width}.png`) });
      await scan(`payment-confirmation-${width}`);
      await page.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
      await expect(trigger).toBeFocused();
      assert.equal(writes.length, 0);
      await trigger.click();
      await dialog.getByRole('button', { name: 'Keep editing', exact: true }).click();
      assert.equal(writes.length, 0);
      if (width === 1440) {
        await trigger.click();
        allowSyntheticWrite = true;
        await dialog
          .getByRole('button', { name: 'Confirm Record payment and receipt', exact: true })
          .click();
        await expect(page.getByRole('alert')).toContainText('allocations do not match');
        allowSyntheticWrite = false;
        assert.equal(writes.length, 1);
        assert.equal(writes[0].path, '/api/fees/payments');
        assert.deepEqual(writes[0].body, {
          studentId: fixture.clerkStudentId,
          date: '2026-10-28',
          reference: 'DEMO-REVIEW-ONLY',
          amount: '40001',
          allocations: [{ chargeId: fixture.clerkChargeId, amount: '40001' }],
          reason: 'Synthetic component review; never record real money',
        });
        assert(writes[0].csrf && writes[0].idempotency);
        await page.screenshot({ path: resolve(out, 'payment-rejected-1440.png') });
      }
    }
    await open('fees', 390);
    await page.getByRole('button', { name: 'Open workspace menu', exact: true }).click();
    const nav = page.getByRole('navigation', { name: 'ERP account navigation', exact: true });
    await expect(nav.locator('a[href="/fees"]')).toHaveAttribute('aria-current', 'page');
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
        .locator('.clerk-experience a')
        .first()
        .evaluate((e) => getComputedStyle(e).transitionDuration === '0s'),
    );
    scenario = 'denied';
    await page.goto(`http://127.0.0.1:${port}/fees?denied=1`);
    await expect(
      page.getByRole('status').filter({ hasText: 'Fee account permission is required.' }),
    ).toBeVisible();
    await expect(page.locator('article[aria-label^="Fee ledger"]')).toHaveCount(0);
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
