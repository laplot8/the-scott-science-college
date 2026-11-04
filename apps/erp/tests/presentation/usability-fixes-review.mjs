// Component-only acceptance: real frontend, intercepted synthetic DTOs, no ERP backend.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const erp = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const root = resolve(erp, '../..');
const require = createRequire(resolve(erp, 'package.json'));
const { build } = require(
  require.resolve('esbuild', { paths: [dirname(require.resolve('tsx/package.json'))] }),
);
const { chromium, expect } = require('@playwright/test');
assert(process.argv.includes('--component-only'), 'Explicit component-only opt-in required');
const argument = (name) => process.argv[process.argv.indexOf(name) + 1];
assert(process.argv.includes('--evidence'), 'Fresh ignored evidence directory required');
const out = resolve(root, argument('--evidence'));
assert(out.startsWith(resolve(root, '.local') + sep));
const before = process.argv.includes('--before');
const baseline = resolve(root, '.local/task04-targeted-uiux-2026-11-03');
if (before) {
  const manifest = JSON.parse(
    await readFile(resolve(baseline, 'preservation-before.json'), 'utf8'),
  );
  for (const relative of [
    'apps/erp/src/components/identity-forms.tsx',
    'apps/erp/src/components/workspace-filters.tsx',
  ]) {
    const bytes = await readFile(resolve(baseline, 'before', relative));
    assert.equal(
      createHash('sha256').update(bytes).digest('hex'),
      manifest['scott-erp-portal-uiux'].hashes[relative],
    );
  }
}
await mkdir(out, { recursive: false });
const navigation = `import{useSyncExternalStore}from'react';const subscribe=cb=>{addEventListener('popstate',cb);return()=>removeEventListener('popstate',cb)};export const usePathname=()=>useSyncExternalStore(subscribe,()=>location.pathname,()=>'/account');export const useSearchParams=()=>new URLSearchParams(useSyncExternalStore(subscribe,()=>location.search,()=>''));export const useRouter=()=>({push:u=>{window.componentNavigations.push(u);history.pushState(null,'',u);dispatchEvent(new PopStateEvent('popstate'))},replace:u=>{history.replaceState(null,'',u);dispatchEvent(new PopStateEvent('popstate'))},refresh:()=>{}});`;
const entry = `import React from'react';import{createRoot}from'react-dom/client';import{usePathname}from'next/navigation';import Layout from'${resolve(erp, 'src/app/layout.tsx')}';import{AccountSecurity}from'${resolve(erp, 'src/components/identity-forms.tsx')}';import{SearchField}from'${resolve(erp, 'src/components/workspace-filters.tsx')}';import{WorkspaceShell}from'${resolve(erp, 'src/components/workspace-shell.tsx')}';import{DashboardWorkspace}from'${resolve(erp, 'src/components/dashboard-workspace.tsx')}';import{RegistryWorkspace}from'${resolve(erp, 'src/components/registry-workspace.tsx')}';import{FeeWorkspace}from'${resolve(erp, 'src/components/fee-workspace.tsx')}';import{PayrollWorkspace}from'${resolve(erp, 'src/components/payroll-workspace.tsx')}';import{syntheticAccount}from'${resolve(erp, 'tests/presentation/fixtures.ts')}';const q=new URLSearchParams(location.search),screen=q.get('screen')??'account',state=q.get('state')??'locked',me=syntheticAccount('Principal');me.actions=[];me.needsMfa=['locked','unenrolled'].includes(state);me.mfaEnabled=!['unenrolled','ordinary'].includes(state);window.componentNavigations=[];window.componentCommits=[];function SearchProbe(){const[value,setValue]=React.useState(''),[shown,setShown]=React.useState(true);return <><button onClick={()=>setValue('RESET')}>Reset fixture value</button><button onClick={()=>setShown(false)}>Unmount fixture search</button>{shown&&<SearchField label="Delayed standalone search" name="delayed" value={value} onValue={next=>{window.componentCommits.push(next);setTimeout(()=>setValue(next),500)}}/>}</>}function Review(){const p=usePathname();return <Layout><title>Scott synthetic frontend review</title><p className="status">LOCAL COMPONENT TEST — Synthetic DTOs. No authenticated session or database.</p>{p==='/dashboard'?<p>Component navigation target only; no dashboard authorization is simulated.</p>:screen==='account'?<AccountSecurity initial={me}/>:<WorkspaceShell me={me} title="Synthetic search review">{screen==='delayed-search'?<SearchProbe/>:screen==='dashboard'?<DashboardWorkspace roles={me.roles} actions={[]} today="2026-11-03"/>:screen==='registry'?<RegistryWorkspace csrf={me.csrf} manage={false} guardian={false} rosterAllowed={true} officePresentation/>:screen==='fees'?<FeeWorkspace csrf={me.csrf} actions={['fees.read']} userId={me.id} officePresentation/>:<PayrollWorkspace csrf={me.csrf} actions={['payroll.office']} userId={me.id}/>}</WorkspaceShell>}</Layout>}createRoot(document).render(<Review/>);`;
const virtual = {
  'next/navigation': navigation,
  'next/link': `import{useRouter}from'next/navigation';export default function Link({href,children,prefetch,...p}){const r=useRouter();return <a href={href} {...p} onClick={e=>{p.onClick?.(e);if(!e.defaultPrevented&&e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();r.push(href)}}}>{children}</a>}`,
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
      name: 'synthetic-component-only',
      setup(b) {
        if (before)
          b.onLoad({ filter: /(?:identity-forms|workspace-filters)\.tsx$/ }, async ({ path }) => ({
            contents: await readFile(
              resolve(baseline, 'before', 'apps/erp', path.slice(erp.length + 1)),
              'utf8',
            ),
            loader: 'tsx',
          }));
        b.onResolve({ filter: /^next\/(navigation|link|image)$/ }, ({ path }) => ({
          path,
          namespace: 'component',
        }));
        b.onLoad({ filter: /.*/, namespace: 'component' }, ({ path }) => ({
          contents: virtual[path],
          loader: 'tsx',
          resolveDir: erp,
        }));
      },
    },
  ],
});
const fixtureBundle = await build({
  stdin: {
    contents: `export * from '${resolve(erp, 'tests/presentation/fixtures.ts')}';export * from '${resolve(erp, 'tests/presentation/clerk-fixtures.ts')}';export * from '${resolve(erp, 'tests/presentation/staff-fixtures.ts')}';`,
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
    Buffer.from(fixtureBundle.outputFiles[0].contents).toString('base64')
);
const files = new Map(bundle.outputFiles.map((f) => [basename(f.path), f.contents]));
const js = [...files.keys()].find((x) => x.endsWith('.js')),
  css = [...files.keys()].find((x) => x.endsWith('.css'));
assert(js && css);
let serverApiRequests = 0;
const server = createServer((req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
  if (pathname.startsWith('/api/')) {
    serverApiRequests++;
    res.writeHead(403);
    res.end('Component server denies every real API request.');
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const file = files.get(pathname.slice(1));
  res.setHeader(
    'Content-Type',
    file
      ? ({
          '.js': 'text/javascript',
          '.css': 'text/css',
          '.png': 'image/png',
          '.woff2': 'font/woff2',
        }[extname(pathname)] ?? 'application/octet-stream')
      : 'text/html',
  );
  res.end(
    file ??
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/${css}"></head><body><script src="/${js}"></script></body></html>`,
  );
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { port, address } = server.address();
assert.equal(address, '127.0.0.1');
assert(![3000, 4600, 4602, 4705, 27028, 27029, 3443, 3444].includes(port));
const origin = `http://127.0.0.1:${port}`,
  rows = [],
  errors = [],
  unexpected = [],
  reads = [],
  writes = [];
let browser;
async function check(name, run) {
  await run();
  rows.push({ name, passed: true });
}
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
  const context = await browser.newContext({ deviceScaleFactor: 1 });
  await context.route('**/*', async (route) => {
    const req = route.request(),
      u = new URL(req.url());
    if (u.origin !== origin) {
      unexpected.push('foreign origin');
      return route.abort();
    }
    if (!u.pathname.startsWith('/api/')) return route.continue();
    const endpoint = u.pathname.replace(/\/$/, '');
    let data;
    if (req.method() !== 'GET') {
      const state = new URL(req.headers().referer ?? origin).searchParams;
      writes.push({ path: u.pathname, csrf: req.headers()['x-csrf-token'] });
      if (
        ![
          '/api/identity/mfa/verify',
          '/api/identity/mfa/enroll',
          '/api/identity/mfa/confirm',
          '/api/identity/mfa/recover',
        ].includes(u.pathname)
      ) {
        unexpected.push(u.pathname);
        return route.abort();
      }
      if (state.get('outcome') === 'invalid')
        return route.fulfill({
          status: 400,
          json: {
            ok: false,
            error: { message: 'Invalid, expired or already-used verification code.' },
          },
        });
      if (u.pathname.endsWith('/enroll'))
        data = { secret: 'SYNTHETIC_COMPONENT_ONLY', uri: 'synthetic-component-only' };
      else {
        data = fixture.syntheticAccount('Principal');
        data.actions = [];
        data.csrf = 'SYNTHETIC_ROTATED_COMPONENT_ONLY';
        if (u.pathname.endsWith('/confirm'))
          data.recoveryCodes = ['SYNTHETIC-RECOVERY-ONE', 'SYNTHETIC-RECOVERY-TWO'];
      }
    } else {
      reads.push(u.pathname + u.search);
      if (endpoint === '/api/dashboard') data = fixture.syntheticOverview('Principal');
      else if (endpoint === '/api/registry/records')
        data = fixture.clerkRegistry(u.searchParams.get('kind') ?? 'Student');
      else if (endpoint === '/api/registry/allocations') data = [];
      else if (endpoint === '/api/fees/view') data = fixture.clerkFees();
      else if (endpoint === '/api/payroll/view') {
        data = fixture.staffPayroll();
        data.office = true;
        data.lines = [];
        data.employeePage = Number(u.searchParams.get('employeePage') ?? 1);
      } else {
        unexpected.push(u.pathname);
        return route.abort();
      }
    }
    return route.fulfill({ status: 200, json: { ok: true, data } });
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  const go = async (query) => {
    reads.length = 0;
    writes.length = 0;
    await page.goto(origin + '/review?' + query);
    await page.evaluate(() => document.fonts.ready);
  };
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await check(`MFA locked/unlocked, keyboard and reflow ${width}`, async () => {
      await page.setViewportSize({ width, height: 960 });
      await go('screen=account&state=locked');
      await expect(page.getByText('Protected access is locked', { exact: false })).toBeVisible();
      await expect(
        page.getByRole('link', { name: 'Continue to Dashboard', exact: true }),
      ).toHaveCount(0);
      await page.screenshot({ path: resolve(out, `mfa-locked-${width}.png`), fullPage: true });
      await page.getByLabel('Authenticator code', { exact: true }).fill('123456');
      await page.getByRole('button', { name: 'Verify authenticator', exact: true }).click();
      await expect(page.getByRole('status')).toHaveText('Saved securely.');
      if (!before) {
        const link = page.getByRole('link', { name: 'Continue to Dashboard', exact: true });
        await expect(link).toBeVisible();
        await expect(
          page.getByText('MFA is verified for this session.', { exact: false }),
        ).toBeVisible();
        await expect(
          page.getByRole('button', { name: 'Verify again for a sensitive action', exact: true }),
        ).toBeVisible();
        await link.focus();
        // Use real keyboard navigation to activate :focus-visible after pointer verification.
        await page.keyboard.press('Tab');
        await page.keyboard.press('Shift+Tab');
        await expect(link).toBeFocused();
        const geometry = await link.evaluate((el) => ({
          height: el.getBoundingClientRect().height,
          family: getComputedStyle(el).fontFamily,
          outline: getComputedStyle(el).outlineStyle,
        }));
        assert(geometry.height >= 44);
        assert(geometry.family.includes('Scott Portal Sans'));
        assert.notEqual(geometry.outline, 'none');
      } else
        await expect(
          page.getByRole('button', { name: 'Verify authenticator', exact: true }),
        ).toBeVisible();
      assert.equal(writes.length, 1);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true,
      );
      await page.screenshot({ path: resolve(out, `mfa-verified-${width}.png`), fullPage: true });
      if (!before) {
        await page.getByRole('link', { name: 'Continue to Dashboard', exact: true }).press('Enter');
        await expect(page).toHaveURL(/\/dashboard$/);
      }
    });
  }
  await check('failed verification remains locked with its original error', async () => {
    await go('screen=account&state=locked&outcome=invalid');
    await page.getByLabel('Authenticator code', { exact: true }).fill('123456');
    await page.getByRole('button', { name: 'Verify authenticator', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveText(
      'Invalid, expired or already-used verification code.',
    );
    await expect(page.getByText('Protected access is locked', { exact: false })).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Continue to Dashboard', exact: true }),
    ).toHaveCount(0);
  });
  await check('enrollment retains one-time recovery acknowledgment', async () => {
    await go('screen=account&state=unenrolled');
    await page
      .getByLabel('Confirm current password', { exact: true })
      .fill('SYNTHETIC-COMPONENT-PASSWORD');
    await page.getByRole('button', { name: 'Set up authenticator' }).click();
    await page.getByLabel('Authenticator code', { exact: true }).fill('123456');
    await page.getByRole('button', { name: 'Confirm enrollment' }).click();
    await expect(page.getByRole('heading', { name: 'Save your recovery codes now' })).toBeVisible();
    await page.getByRole('button', { name: 'I saved these codes' }).click();
    await expect(page.getByText('SYNTHETIC-RECOVERY-ONE')).toHaveCount(0);
    assert.equal(writes.length, 2);
  });
  await check('unenrolled ordinary account is not described as MFA verified', async () => {
    await go('screen=account&state=ordinary');
    await expect(page.getByText('MFA is verified', { exact: false })).toHaveCount(0);
    if (!before)
      await expect(
        page.getByRole('link', { name: 'Continue to Dashboard', exact: true }),
      ).toBeVisible();
  });
  await check(
    'recovery response updates the DTO and optional re-verification uses returned CSRF',
    async () => {
      await go('screen=account&state=locked');
      await page.getByLabel('Recovery code', { exact: true }).fill('A'.repeat(24));
      await page.getByRole('button', { name: 'Use recovery code', exact: true }).click();
      await expect(page.getByRole('status')).toHaveText('Saved securely.');
      await page.getByLabel('Authenticator code', { exact: true }).fill('123456');
      await page
        .getByRole('button', {
          name: before ? 'Verify authenticator' : 'Verify again for a sensitive action',
          exact: true,
        })
        .click();
      await expect.poll(() => writes.length).toBe(2);
      assert.equal(writes[1].csrf, 'SYNTHETIC_ROTATED_COMPONENT_ONLY');
    },
  );
  const search = {
    dashboard: ['Search exception label or source ID', 'search'],
    registry: ['Search name or identifier', 'q'],
    fees: ['Search fee student name, code or ID', 'studentSearch'],
    payroll: ['Employee search (name, DEMO code or UUID)', 'employeeSearch'],
  };
  for (const [screen, [label, key]] of Object.entries(search)) {
    await check(
      `${screen}: fast Enter once, delayed Enter, debounce, clear and history`,
      async () => {
        await go(`screen=${screen}&state=unlocked`);
        const input = page.getByLabel(label, { exact: true });
        await expect(input).toBeVisible();
        await input.fill('FAST-ENTER');
        await input.press('Enter');
        await page.waitForTimeout(450);
        const navigations = await page.evaluate(() => window.componentNavigations);
        if (before && screen === 'dashboard') assert.equal(navigations.length, 0);
        else {
          assert.equal(navigations.length, 1);
          assert.equal(new URL(page.url()).searchParams.get(key), 'FAST-ENTER');
        }
        if (before) return;
        await input.press('Enter');
        await page.waitForTimeout(350);
        assert.equal((await page.evaluate(() => window.componentNavigations)).length, 1);
        await input.fill('DEBOUNCED');
        await expect.poll(() => new URL(page.url()).searchParams.get(key)).toBe('DEBOUNCED');
        assert.equal((await page.evaluate(() => window.componentNavigations)).length, 2);
        await input.press('Enter');
        await page.waitForTimeout(350);
        // Fees' existing native form normalizes studentPage=1 out of the URL.
        // Preserve that single intentional navigation; never add a debounce duplicate.
        const submittedCount = screen === 'fees' ? 3 : 2;
        assert.equal(
          (await page.evaluate(() => window.componentNavigations)).length,
          submittedCount,
        );
        await input.fill('');
        await input.press('Enter');
        await expect.poll(() => new URL(page.url()).searchParams.get(key)).toBe(null);
        assert.equal(
          (await page.evaluate(() => window.componentNavigations)).length,
          submittedCount + 1,
        );
        await page.goBack();
        await expect(input).toHaveValue('DEBOUNCED');
        await page.goForward();
        await expect(input).toHaveValue('');
        assert.equal(writes.length, 0);
      },
    );
  }
  if (!before) {
    await check(
      'standalone deduplication before parent props arrive, external reset and unmount',
      async () => {
        await go('screen=delayed-search&state=unlocked');
        const input = page.getByLabel('Delayed standalone search', { exact: true });
        await input.fill('FIRST');
        await input.press('Enter');
        await input.press('Enter');
        assert.deepEqual(await page.evaluate(() => window.componentCommits), ['FIRST']);
        await page.waitForTimeout(650);
        await input.fill('SECOND');
        await expect.poll(() => page.evaluate(() => window.componentCommits.length)).toBe(2);
        await input.press('Enter');
        await page.waitForTimeout(650);
        assert.deepEqual(await page.evaluate(() => window.componentCommits), ['FIRST', 'SECOND']);
        await input.fill('');
        await input.press('Enter');
        await page.waitForTimeout(650);
        await input.fill('DISCARDED');
        await page.getByRole('button', { name: 'Reset fixture value', exact: true }).click();
        await expect(input).toHaveValue('RESET');
        await page.waitForTimeout(450);
        await input.fill('UNMOUNTED');
        await page.getByRole('button', { name: 'Unmount fixture search', exact: true }).click();
        await page.waitForTimeout(450);
        assert.deepEqual(await page.evaluate(() => window.componentCommits), [
          'FIRST',
          'SECOND',
          '',
        ]);
      },
    );
    for (const width of [390, 1440]) {
      await check(`MFA accessibility ${width}`, async () => {
        await page.setViewportSize({ width, height: 960 });
        await go('screen=account&state=unlocked');
        await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
        const violations = await page.evaluate(async () =>
          (
            await window.axe.run(document, {
              runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
            })
          ).violations.map((v) => v.id),
        );
        assert.deepEqual(violations, []);
      });
    }
    await check('reduced motion retains MFA continuation and search', async () => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await go('screen=account&state=unlocked');
      await expect(
        page.getByRole('link', { name: 'Continue to Dashboard', exact: true }),
      ).toBeVisible();
      await go('screen=dashboard&state=unlocked');
      const input = page.getByLabel('Search exception label or source ID', { exact: true });
      await input.fill('REDUCED');
      await input.press('Enter');
      await expect.poll(() => new URL(page.url()).searchParams.get('search')).toBe('REDUCED');
    });
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(unexpected, []);
  assert.equal(serverApiRequests, 0);
  await writeFile(
    resolve(out, 'results.json'),
    JSON.stringify(
      {
        complete: true,
        componentOnly: true,
        authenticatedAcceptance: false,
        before,
        rows,
        errors,
        unexpected,
        server: { address, port },
        realApiRequests: serverApiRequests,
        browserVersion: browser.version(),
      },
      null,
      2,
    ),
  );
  console.log(
    JSON.stringify({
      passed: rows.length,
      componentOnly: true,
      authenticatedAcceptance: false,
      evidence: out,
    }),
  );
} catch (error) {
  await writeFile(
    resolve(out, 'results.json'),
    JSON.stringify(
      {
        complete: false,
        componentOnly: true,
        before,
        rows,
        errors,
        unexpected,
        failure: String(error),
      },
      null,
      2,
    ),
  );
  throw error;
} finally {
  await browser?.close();
  await new Promise((r) => server.close(r));
}
