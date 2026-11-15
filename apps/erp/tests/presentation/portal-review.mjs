// A database-free component harness, never an authenticated ERP runtime.
import { createRequire } from 'node:module';
import { writeFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, resolve, extname, basename, sep } from 'node:path';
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
const evidence =
  evidenceIndex < 0
    ? resolve(erp, '../../.local/portal-premium-phase1', phase)
    : resolve(erp, '../..', process.argv[evidenceIndex + 1]);
assert(evidence.startsWith(resolve(erp, '../../.local') + sep));
await mkdir(evidence, { recursive: evidenceIndex < 0 });
const navigation = `import {useSyncExternalStore} from 'react';
const subscribe=(cb)=>{window.addEventListener('popstate',cb);return()=>window.removeEventListener('popstate',cb)};
export const usePathname=()=>useSyncExternalStore(subscribe,()=>location.pathname,()=>'/dashboard');
export const useSearchParams=()=>new URLSearchParams(useSyncExternalStore(subscribe,()=>location.search,()=>''));
export const useRouter=()=>({push:(url)=>{history.pushState(null,'',url);dispatchEvent(new PopStateEvent('popstate'))},replace:(url)=>{history.replaceState(null,'',url);dispatchEvent(new PopStateEvent('popstate'))},refresh:()=>{}});`;
const view = `import {syntheticOverview,reviewRoles} from '${resolve(erp, 'tests/presentation/fixtures.ts')}';
export function useDomainView(area){const p=new URLSearchParams(location.search);const role=reviewRoles.find(r=>r===p.get('role'))??'Principal';const data=syntheticOverview(role);if(p.get('state')==='empty'){data.cards=[];data.journeys=[];data.exceptions=[];data.total=0;}if(p.get('state')==='long'){data.cards[0].label='Synthetic long academic oversight and administrative responsibilities';data.cards[0].value='1234567890';data.exceptions[0].id='SYNTHETIC-VERY-LONG-SOURCE-IDENTIFIER-'.repeat(4);}return {data:area==='dashboard'?(p.get('state')==='error'?null:data):{unread:0,notifications:[]},loading:p.get('state')==='loading',error:p.get('state')==='error'?'Synthetic unavailable-source error':'',reload:()=>{}}}`;
const entry = `import React from 'react';import {createRoot} from 'react-dom/client';
import Layout from '${resolve(erp, 'src/app/layout.tsx')}';
import {WorkspaceShell} from '${resolve(erp, 'src/components/workspace-shell.tsx')}';
import {DashboardWorkspace} from '${resolve(erp, 'src/components/dashboard-workspace.tsx')}';
import {Save,Field} from '${resolve(erp, 'src/components/domain-forms.tsx')}';
import {syntheticAccount,reviewRoles} from '${resolve(erp, 'tests/presentation/fixtures.ts')}';
const role=reviewRoles.find(r=>r===new URLSearchParams(location.search).get('role'))??'Principal';
createRoot(document).render(<Layout><title>Synthetic ERP component review</title><p style={{padding:'10px',background:'#fff4d6',color:'#15364A',textAlign:'center',fontSize:'13px'}}>ISOLATED COMPONENT REVIEW · Synthetic data · No authenticated session or database</p><WorkspaceShell me={syntheticAccount(role)} title="Dashboard" eyebrow="COMPONENT REVIEW ONLY">{${phase === 'before'} && <p>Active roles: {role}.</p>}<DashboardWorkspace roles={[role]} today="2026-10-28"/>{new URLSearchParams(location.search).get('state')==='dialog' && <form onSubmit={e=>{e.preventDefault();document.body.dataset.componentSubmissions=String(Number(document.body.dataset.componentSubmissions??'0')+1)}}><Field name="reason" label="Synthetic review reason" defaultValue="Component-only example" required/><Save busy={false} confirm="synthetic UI action">Record synthetic UI action</Save></form>}</WorkspaceShell></Layout>);`;
const virtual = {
  'next/navigation': navigation,
  'next/link': `export default function Link({href,children,...props}){return <a href={href} {...props}>{children}</a>}`,
  'next/image': `export default function Image({src,priority,...props}){return <img src={typeof src==='string'?src:src.src} {...props}/>}`,
  'review-view': view,
};
const result = await build({
  stdin: { contents: entry, loader: 'tsx', resolveDir: erp },
  bundle: true,
  write: false,
  outdir: evidence,
  entryNames: 'review',
  assetNames: '[name]-[hash]',
  format: 'iife',
  platform: 'browser',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.png': 'file', '.woff2': 'file' },
  plugins: [
    {
      name: 'component-review-only',
      setup(b) {
        b.onResolve({ filter: /^next\/(navigation|link|image)$/ }, (args) => ({
          path: args.path,
          namespace: 'review',
        }));
        b.onResolve({ filter: /use-domain-view$/ }, () => ({
          path: 'review-view',
          namespace: 'review',
        }));
        b.onLoad({ filter: /.*/, namespace: 'review' }, (args) => ({
          contents: virtual[args.path],
          loader: 'tsx',
          resolveDir: erp,
        }));
      },
    },
  ],
});
const files = new Map(result.outputFiles.map((f) => [basename(f.path), f.contents]));
const js = [...files.keys()].find((f) => f.endsWith('.js')),
  css = [...files.keys()].find((f) => f.endsWith('.css'));
assert(js && css);
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://127.0.0.1').pathname;
  if (path.startsWith('/api/')) {
    res.writeHead(403);
    res.end();
    return;
  }
  const file = files.get(path.slice(1));
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (file) {
    res.setHeader(
      'Content-Type',
      { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }[
        extname(path)
      ],
    );
    res.end(file);
    return;
  }
  res.setHeader('Content-Type', 'text/html');
  res.end(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Synthetic ERP component review</title><link rel="stylesheet" href="/${css}"></head><body><script src="/${js}"></script></body></html>`,
  );
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
assert(![3000, 4600, 4602, 27028].includes(port));
let browser;
const rows = [],
  violations = [],
  errors = [],
  blocked = [];
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
  const context = await browser.newContext({ deviceScaleFactor: 1 });
  await context.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.origin !== `http://127.0.0.1:${port}` || u.pathname.startsWith('/api/')) {
      blocked.push(u.pathname);
      return route.abort();
    }
    return route.continue();
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    await page.goto(`http://127.0.0.1:${port}/dashboard`);
    await page.getByRole('heading', { name: 'Principal overview', exact: true }).waitFor();
    rows.push(
      await page.evaluate(() => ({
        width: innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        contentWidth: document.querySelector('.workspace-content').getBoundingClientRect().width,
        firstMetricY:
          [...document.querySelectorAll('.summary')]
            .find((el) => el.checkVisibility())
            ?.getBoundingClientRect().y ?? null,
      })),
    );
    await page.screenshot({ path: resolve(evidence, `principal-${width}.png`), fullPage: true });
    if (phase === 'after') {
      assert(rows.at(-1).scrollWidth <= width);
      await page.locator('.principal-filter-disclosure > summary').click();
      const targets = await page
        .getByRole('form', { name: 'Overview filters' })
        .locator('input, select, button')
        .evaluateAll((elements) =>
          elements.map((el) => ({
            height: el.getBoundingClientRect().height,
            visible: el.getClientRects().length > 0,
          })),
        );
      assert.equal(targets.length, 5);
      assert(targets.every((t) => t.visible && t.height >= 44));
      if (width === 320) {
        const table = page.getByRole('region', { name: 'Items to review', exact: true });
        await expect(
          page.getByText('Scroll horizontally when columns extend beyond this panel.', {
            exact: true,
          }),
        ).toBeVisible();
        assert(await table.evaluate((el) => el.scrollWidth > el.clientWidth));
        await table.focus();
        await table.press('ArrowRight');
        await expect.poll(() => table.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
        await table.evaluate((el) => (el.scrollLeft = el.scrollWidth));
        await page.screenshot({
          path: resolve(evidence, 'table-scrolled-320.png'),
          fullPage: true,
        });
        await table.evaluate((el) => (el.scrollLeft = 0));
        await table.blur();
      }
      await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
      const result = await page.evaluate(async () =>
        window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
        }),
      );
      violations.push({ width, ids: result.violations.map((v) => v.id) });
      assert.deepEqual(result.violations, []);
      if (width <= 800) {
        const menu = page.getByRole('button', { name: 'Open workspace menu', exact: true });
        await menu.focus();
        await menu.press('Enter');
        const dialog = page.getByRole('dialog', { name: 'Workspace navigation', exact: true });
        await dialog.waitFor();
        assert(
          await dialog
            .getByRole('button', { name: 'Close workspace menu', exact: true })
            .evaluate((el) => el === document.activeElement),
        );
        await page.screenshot({ path: resolve(evidence, `drawer-${width}.png`), fullPage: true });
        const drawerResult = await page.evaluate(async () =>
          window.axe.run(document, {
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
          }),
        );
        violations.push({ width, drawer: true, ids: drawerResult.violations.map((v) => v.id) });
        assert.deepEqual(drawerResult.violations, []);
        await page.keyboard.press('Shift+Tab');
        assert(await dialog.evaluate((el) => el.contains(document.activeElement)));
        await page.keyboard.press('Tab');
        assert(
          await dialog
            .getByRole('button', { name: 'Close workspace menu', exact: true })
            .evaluate((el) => el === document.activeElement),
        );
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
        assert(await menu.evaluate((el) => el === document.activeElement));
      }
    }
  }
  if (phase === 'after') {
    for (const role of ['Principal', 'Teacher', 'Student', 'Clerk', 'Staff'])
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 960 });
        await page.goto(`http://127.0.0.1:${port}/dashboard?role=${role}`);
        await page.getByRole('heading', { name: `${role} overview`, exact: true }).waitFor();
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.screenshot({
          path: resolve(evidence, `${role.toLowerCase()}-${width}.png`),
          fullPage: true,
        });
        if (width === 390) {
          const trigger = page.getByRole('button', { name: 'Open workspace menu', exact: true });
          await trigger.click();
          const nav = page.getByRole('navigation', { name: 'ERP account navigation', exact: true });
          await expect(nav.getByRole('link', { name: 'Dashboard', exact: true })).toHaveAttribute(
            'aria-current',
            'page',
          );
          await expect(nav.locator('a[href="/accounts"]')).toHaveCount(
            role === 'Principal' ? 1 : 0,
          );
          await expect(nav.locator('a[href="/fees"]')).toHaveCount(
            ['Principal', 'Clerk', 'Student'].includes(role) ? 1 : 0,
          );
          await expect(nav.locator('a[href="/payroll"]')).toHaveCount(role === 'Student' ? 0 : 1);
          const accountGroup = nav.locator('a[href="/account"]').locator('xpath=ancestor::details');
          if (await accountGroup.count()) await accountGroup.locator('summary').click();
          await nav
            .getByRole('link', { name: 'Account & security', exact: true })
            .scrollIntoViewIfNeeded();
          await page.screenshot({
            path: resolve(evidence, `role-drawer-${role.toLowerCase()}-390.png`),
            fullPage: false,
          });
          await page.keyboard.press('Escape');
          await expect(trigger).toBeFocused();
        }
        await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
        const roleResult = await page.evaluate(async () =>
          window.axe.run(document, {
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
          }),
        );
        violations.push({ width, role, ids: roleResult.violations.map((v) => v.id) });
        assert.deepEqual(roleResult.violations, []);
      }
    for (const state of ['empty', 'error', 'loading', 'long']) {
      await page.setViewportSize({ width: 320, height: 960 });
      await page.goto(`http://127.0.0.1:${port}/dashboard?state=${state}`);
      await page.locator('.workspace-body').waitFor();
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: resolve(evidence, `state-${state}-320.png`), fullPage: true });
    }
    for (const width of [720, 360]) {
      await page.setViewportSize({ width, height: 960 });
      await page.goto(`http://127.0.0.1:${port}/dashboard`);
      await page.getByRole('heading', { name: 'Principal overview', exact: true }).waitFor();
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: resolve(evidence, `text200-${width}.png`), fullPage: true });
    }
    // Existing form and query logic is exercised without an API or database.
    await page.setViewportSize({ width: 390, height: 960 });
    await page.goto(`http://127.0.0.1:${port}/dashboard`);
    await page.locator('.principal-filter-disclosure > summary').click();
    await page.getByLabel('From local date', { exact: true }).fill('2026-10-01');
    await page.getByLabel('Through local date', { exact: true }).fill('2026-10-21');
    await page.getByRole('button', { name: 'Apply overview filters', exact: true }).click();
    await page.waitForURL(/from=2026-10-01/);
    assert.equal(new URL(page.url()).searchParams.get('to'), '2026-10-21');
    const search = page.getByLabel('Search exception label or source ID', { exact: true });
    await search.fill('synthetic-review');
    await page.waitForURL(/search=synthetic-review/);
    await page.goBack();
    await expect(search).toHaveValue('');
    await page.goForward();
    await expect(search).toHaveValue('synthetic-review');
    await page.getByRole('button', { name: 'Open workspace menu', exact: true }).click();
    await page.setViewportSize({ width: 1440, height: 960 });
    await page
      .getByRole('dialog', { name: 'Workspace navigation', exact: true })
      .waitFor({ state: 'detached' });
    assert(
      await page
        .getByRole('navigation', { name: 'ERP account navigation', exact: true })
        .isVisible(),
    );
    await page.setViewportSize({ width: 390, height: 960 });
    assert.equal(
      await page
        .getByRole('button', { name: 'Open workspace menu', exact: true })
        .getAttribute('aria-expanded'),
      'false',
    );
    await page.goto(`http://127.0.0.1:${port}/dashboard?state=dialog`);
    await page.getByRole('button', { name: 'Record synthetic UI action', exact: true }).click();
    const confirmation = page.getByRole('dialog', {
      name: 'Review synthetic UI action',
      exact: true,
    });
    await confirmation.waitFor();
    assert(
      await confirmation
        .getByRole('button', { name: 'Keep editing', exact: true })
        .evaluate((el) => el === document.activeElement),
    );
    await page.screenshot({ path: resolve(evidence, 'confirmation-390.png'), fullPage: true });
    await page.keyboard.press('Escape');
    await confirmation.waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => document.body.dataset.componentSubmissions ?? '0'), '0');
    assert(
      await page
        .getByRole('button', { name: 'Record synthetic UI action', exact: true })
        .evaluate((el) => el === document.activeElement),
    );
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert(
      await page
        .locator('.navigation-group a')
        .first()
        .evaluate((el) => getComputedStyle(el).transitionDuration === '0s'),
    );
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(blocked, []);
  await writeFile(
    resolve(evidence, 'results.json'),
    JSON.stringify(
      {
        phase,
        componentOnly: true,
        authenticatedAcceptance: false,
        databaseConnected: false,
        port,
        rows,
        violations,
        pageErrors: errors,
        unexpectedNetworkRequests: blocked,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(
    JSON.stringify({
      phase,
      widths: rows,
      axePasses: violations.length,
      pageErrors: errors.length,
      databaseConnected: false,
      authenticatedAcceptance: false,
    }),
  );
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
