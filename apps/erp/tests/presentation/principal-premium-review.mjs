// Database-free acceptance of actual components with explicitly synthetic intercepted DTOs.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile, lstat, realpath } from 'node:fs/promises';
import { basename, dirname, extname, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const erp = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const root = resolve(erp, '../..');

function argumentsFor(flags, values) {
  const options = new Map();
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    assert(flags.includes(key) || values.includes(key), `Unknown argument: ${key}`);
    assert(!options.has(key), `Duplicate argument: ${key}`);
    if (flags.includes(key)) options.set(key, true);
    else {
      const value = args[++i];
      assert(value && !value.startsWith('--'), `Missing value: ${key}`);
      options.set(key, value);
    }
  }
  return options;
}
async function localDirectory(path) {
  const local = resolve(root, '.local');
  assert(path === local || path.startsWith(local + sep), 'Evidence must stay in .local');
  assert(
    (await readFile(resolve(root, '.gitignore'), 'utf8')).split(/\r?\n/).includes('.local/'),
    'Repository must ignore .local evidence',
  );
  const parts = relative(local, path).split(sep).filter(Boolean);
  let current = local;
  for (const part of ['', ...parts]) {
    if (part) current = resolve(current, part);
    const info = await lstat(current);
    assert(
      info.isDirectory() && !info.isSymbolicLink(),
      'Evidence parent must be a real directory',
    );
    assert.equal(info.uid, process.getuid(), 'Evidence directory must belong to this operator');
    assert.equal(await realpath(current), current, 'Symlinked evidence ancestors are forbidden');
  }
}
async function freshEvidence(value) {
  assert(value && !/[\\\0\r\n]/.test(value), 'Explicit evidence path required');
  assert(!value.split('/').includes('..'), 'Evidence traversal is forbidden');
  const path = resolve(root, value);
  const local = resolve(root, '.local');
  assert(path.startsWith(local + sep), 'Evidence must stay in ignored .local');
  assert(relative(local, path).split(sep).length >= 2, 'Use a task-specific evidence parent');
  await localDirectory(dirname(path));
  const exists = await lstat(path).then(
    () => true,
    (error) => {
      if (error.code === 'ENOENT') return false;
      throw error;
    },
  );
  assert(!exists, 'Evidence destination already exists; never overwrite a previous run');
  return path;
}

const options = argumentsFor(
  ['--component-only'],
  ['--evidence', '--before-results', '--before-sha256'],
);
assert(options.has('--component-only'), 'Explicit component-only review required');
const out = await freshEvidence(options.get('--evidence'));
assert.equal(
  options.has('--before-results'),
  options.has('--before-sha256'),
  'Supply both baseline path and hash',
);
let baseline = null;
if (options.has('--before-results')) {
  const path = resolve(root, options.get('--before-results'));
  assert.equal(
    path,
    resolve(root, '.local/task14-principal/before/results.json'),
    'Use only the known synthetic Task 14 baseline',
  );
  await localDirectory(dirname(path));
  const info = await lstat(path);
  assert(
    info.isFile() && !info.isSymbolicLink() && info.size < 2 * 1024 * 1024,
    'Invalid baseline file',
  );
  const bytes = await readFile(path);
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    options.get('--before-sha256'),
    'Baseline hash mismatch',
  );
  baseline = JSON.parse(bytes);
}

const require = createRequire(resolve(erp, 'package.json'));
const { build } = require(
  require.resolve('esbuild', { paths: [dirname(require.resolve('tsx/package.json'))] }),
);
const { chromium, expect } = require('@playwright/test');
await mkdir(out, { recursive: false, mode: 0o700 });
const navigation = `import{useSyncExternalStore}from'react';const subscribe=cb=>{addEventListener('popstate',cb);return()=>removeEventListener('popstate',cb)};export const usePathname=()=>useSyncExternalStore(subscribe,()=>location.pathname,()=>'/dashboard');export const useSearchParams=()=>new URLSearchParams(useSyncExternalStore(subscribe,()=>location.search,()=>''));export const useRouter=()=>({push:u=>{window.componentNavigations.push(u);history.pushState(null,'',u);dispatchEvent(new PopStateEvent('popstate'))},replace:u=>{history.replaceState(null,'',u);dispatchEvent(new PopStateEvent('popstate'))},refresh:()=>{window.componentRefreshes++}});`;
const entry = `import React from 'react';import{createRoot}from'react-dom/client';import Layout from '${resolve(erp, 'src/app/layout.tsx')}';import{WorkspaceShell}from'${resolve(erp, 'src/components/workspace-shell.tsx')}';import{DashboardWorkspace}from'${resolve(erp, 'src/components/dashboard-workspace.tsx')}';import{AccountSecurity}from'${resolve(erp, 'src/components/identity-forms.tsx')}';import{simpleAccount}from'${resolve(erp, 'tests/presentation/simple-fixtures.ts')}';import{studentAccount}from'${resolve(erp, 'tests/presentation/student-fixtures.ts')}';import{clerkAccount}from'${resolve(erp, 'tests/presentation/clerk-fixtures.ts')}';import{staffAccount}from'${resolve(erp, 'tests/presentation/staff-fixtures.ts')}';const p=new URLSearchParams(location.search),role=p.get('fixtureRole')??'Principal',me=role==='Student'?studentAccount():role==='Clerk'?clerkAccount():role==='Staff'?staffAccount():simpleAccount(role);window.componentNavigations=[];window.componentRefreshes=0;createRoot(document).render(<Layout><title>Task 14 synthetic component review</title><p className="status">LOCAL COMPONENT REVIEW — Synthetic data. No authenticated session, database or real transactions.</p>{p.get('view')==='account'?<AccountSecurity initial={me} dashboardStepUp/>:<WorkspaceShell me={me} title="Dashboard" eyebrow="SYNTHETIC COMPONENT REVIEW"><DashboardWorkspace roles={me.roles} actions={me.actions} userId={me.id} displayName={me.displayName} today={role==='Principal'?'2026-11-05':'2026-11-03'}/></WorkspaceShell>}</Layout>);`;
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
      name: 'synthetic-component-review',
      setup(b) {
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
    contents: [
      'principal-fixtures',
      'fixtures',
      'simple-fixtures',
      'teacher-fixtures',
      'student-fixtures',
      'clerk-fixtures',
      'staff-fixtures',
    ]
      .map((file) => `export * from '${resolve(erp, 'tests/presentation', file + '.ts')}';`)
      .join('\n'),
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
assert.equal(
  fixture.principalOverview().cards.length,
  36,
  'Historical full-density fixture only, never a runtime invariant',
);
const files = new Map(bundle.outputFiles.map((f) => [basename(f.path), f.contents]));
const js = [...files.keys()].find((x) => x.endsWith('.js')),
  css = [...files.keys()].find((x) => x.endsWith('.css'));
assert(js && css);
let realApiRequests = 0;
let activeCheck = 'startup';
const rejectedApiRequests = [];
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://127.0.0.1').pathname;
  if (path.startsWith('/api/')) {
    realApiRequests++;
    rejectedApiRequests.push({ path: req.url, method: req.method, check: activeCheck });
    res.writeHead(403);
    res.end('No real APIs.');
    return;
  }
  const file = files.get(path.slice(1));
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader(
    'Content-Type',
    file
      ? ({
          '.js': 'text/javascript',
          '.css': 'text/css',
          '.png': 'image/png',
          '.woff2': 'font/woff2',
        }[extname(path)] ?? 'application/octet-stream')
      : 'text/html',
  );
  res.end(
    file ??
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/${css}"></head><body><script src="/${js}"></script></body></html>`,
  );
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { address, port } = server.address();
assert.equal(address, '127.0.0.1');
assert(![3000, 3443, 3444, 4600, 4602, 4705, 27028, 27029, 1035, 8035].includes(port));
const origin = `http://127.0.0.1:${port}`;

const rows = [],
  checks = [],
  scans = [],
  errors = [],
  unexpected = [],
  reads = [],
  interceptedMutations = [];
let browser,
  role = 'Principal',
  variant = 'full',
  verification = 'success';
const hash = (s) => createHash('sha256').update(s).digest('hex');
async function check(name, run) {
  activeCheck = name;
  await run();
  checks.push({ name, passed: true });
}
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
  const context = await browser.newContext({ deviceScaleFactor: 1, serviceWorkers: 'block' });
  await context.route('**/*', async (route) => {
    const req = route.request(),
      u = new URL(req.url()),
      endpoint = u.pathname.replace(/\/$/, '');
    if (u.origin !== origin) {
      unexpected.push('foreign origin');
      return route.abort();
    }
    if (!endpoint.startsWith('/api/')) return route.continue();
    if (req.method() !== 'GET') {
      if (
        endpoint === '/api/identity/mfa/verify' &&
        new URL(req.frame().url()).searchParams.get('view') === 'account'
      ) {
        const body = req.postDataJSON();
        assert.deepEqual(Object.keys(body), ['code']);
        assert(req.headers()['x-csrf-token']);
        interceptedMutations.push({ endpoint, syntheticOnly: true, outcome: verification });
        if (verification === 'error')
          return route.fulfill({
            status: 400,
            json: {
              ok: false,
              error: {
                code: 'MFA_INVALID',
                message: 'Invalid, expired or already-used verification code.',
              },
            },
          });
        return route.fulfill({
          status: 200,
          json: { ok: true, data: { ...fixture.simpleAccount('Principal'), needsMfa: false } },
        });
      }
      unexpected.push('mutation:' + endpoint);
      return route.abort();
    }
    reads.push(endpoint + u.search);
    let data;
    if (endpoint === '/api/dashboard') {
      if (['mfa', 'expired', 'error'].includes(variant))
        return route.fulfill({
          status: variant === 'expired' ? 401 : variant === 'mfa' ? 403 : 400,
          json: {
            ok: false,
            error: {
              code:
                variant === 'mfa'
                  ? 'MFA_REQUIRED'
                  : variant === 'expired'
                    ? 'UNAUTHORIZED'
                    : 'INVALID_RANGE',
              message:
                variant === 'mfa'
                  ? 'Verify your authenticator again for this action.'
                  : variant === 'expired'
                    ? 'Sign in to the ERP.'
                    : 'Choose at most 31 local dates.',
            },
          },
        });
      if (variant === 'loading') await new Promise((r) => setTimeout(r, 2000));
      const q = u.searchParams;
      if (q.get('from') && q.get('to') && q.get('from') > q.get('to'))
        return route.fulfill({
          status: 400,
          json: {
            ok: false,
            error: { code: 'INVALID_RANGE', message: 'Choose at most 31 local dates.' },
          },
        });
      data =
        role === 'Principal'
          ? fixture.principalOverview(variant, u.search)
          : role === 'Teacher'
            ? fixture.teacherDashboard()
            : role === 'Student'
              ? fixture.studentDashboard()
              : role === 'Clerk'
                ? fixture.clerkDashboard()
                : fixture.staffDashboard();
    } else if (endpoint === '/api/communications/inbox') data = { unread: 0, notifications: [] };
    else if (endpoint === '/api/scheduling/week')
      data = role === 'Student' ? fixture.studentWeek() : fixture.teachingWeek();
    else if (endpoint === '/api/learning/view')
      data = role === 'Student' ? fixture.studentLearning('Draft') : fixture.simpleLearning();
    else {
      unexpected.push(endpoint);
      return route.abort();
    }
    return route.fulfill({ status: 200, json: { ok: true, data } });
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  async function go(width = 390, query = '') {
    await page.setViewportSize({ width, height: 960 });
    await page.goto(`${origin}/dashboard?fixtureRole=${role}&${query}`, {
      waitUntil: 'domcontentloaded',
    });
    if (variant === 'loading')
      await page.getByRole('status').filter({ hasText: 'Loading authorized sources' }).waitFor();
    else if (['mfa', 'expired', 'error'].includes(variant)) await page.getByRole('alert').waitFor();
    else if (new URLSearchParams(query).get('view') === 'account')
      await page.getByRole('heading', { name: 'Account & security', exact: true }).waitFor();
    else if (new URLSearchParams(query).get('from') > new URLSearchParams(query).get('to'))
      await page.getByRole('alert').waitFor();
    else if (role === 'Principal')
      await page.getByRole('heading', { name: 'Items to review', exact: true }).waitFor();
    else
      await page
        .getByRole('heading', {
          name:
            role === 'Student'
              ? 'My student dashboard'
              : role === 'Clerk'
                ? 'My office dashboard'
                : `${role} overview`,
          exact: true,
        })
        .waitFor();
    if (variant !== 'loading') await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
  }
  async function scan(name) {
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const violations = await page.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
        })
      ).violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) })),
    );
    scans.push({ name, violations });
    assert.deepEqual(violations, []);
  }
  async function geometry() {
    return page.evaluate(() => {
      const y = (s) => {
        const el = document.querySelector(s);
        return el ? el.getBoundingClientRect().top + scrollY : null;
      };
      return {
        width: innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
        firstHighlightY: y('.principal-highlights .summary'),
        firstTaskY: y('[data-task-href]'),
        firstQueueY: y('.principal-queue-grid .summary a'),
        firstReviewY: y('.principal-review-list a'),
        bodyFont: getComputedStyle(document.querySelector('.workspace-body')).fontFamily,
      };
    });
  }
  async function conserve() {
    const expected = fixture
      .principalOverview(variant, new URL(page.url()).search)
      .cards.map((c) => [c.label, c.value, c.basis, c.href]);
    await expect
      .poll(async () =>
        page.locator('.summary[data-source]').evaluateAll((es) =>
          es
            .map((el) => {
              const source = JSON.parse(el.dataset.source);
              return JSON.stringify([
                source.label,
                el.querySelector('strong').textContent,
                el.querySelector('p').textContent,
                el.querySelector('h3 a').getAttribute('href'),
              ]);
            })
            .sort(),
        ),
      )
      .toEqual(expected.map(JSON.stringify).sort());
    const tasks = await page
      .locator('[data-task-href]')
      .evaluateAll((es) => es.map((el) => el.getAttribute('href')));
    assert.deepEqual(
      tasks.sort(),
      fixture
        .principalOverview(variant)
        .journeys.map((j) => j.href)
        .sort(),
    );
    const records = await page
      .locator('[data-review]')
      .evaluateAll((es) => es.map((el) => JSON.parse(el.dataset.review)));
    assert.deepEqual(
      records,
      fixture.principalOverview(variant, new URL(page.url()).search).exceptions,
    );
  }
  async function expand() {
    // Open outer disclosures before their descendants, preserving native semantics.
    for (const d of await page.locator('.principal-premium details').all())
      if (!(await d.evaluate((e) => e.open))) await d.locator(':scope > summary').click();
  }
  for (const width of [320, 360, 390, 768, 1024, 1440])
    await check(`Principal source conservation, layout and access targets ${width}`, async () => {
      await go(width);
      await conserve();
      const normal = await geometry();
      assert(normal.scrollWidth <= width);
      await page.screenshot({ path: resolve(out, `principal-first-screen-${width}.png`) });
      await page.screenshot({
        path: resolve(out, `principal-default-${width}.png`),
        fullPage: true,
      });
      await scan(`default-${width}`);
      await expect(page.locator('.principal-range')).not.toHaveAttribute('open', '');
      await expect(page.locator('.principal-detail-group[open]')).toHaveCount(0);
      assert.equal(await page.locator('.principal-review-list > li:visible').count(), 3);
      await expect(page.locator('.principal-analytics')).toHaveJSProperty('open', width > 1200);
      assert.equal(await page.locator('.principal-queue-grid .summary:visible').count(), 3);
      await expand();
      await conserve();
      const expanded = await geometry();
      assert(expanded.scrollWidth <= width);
      const targets = await page
        .locator(
          '.principal-premium a, .principal-premium button, .principal-premium summary, .principal-premium input, .principal-premium select',
        )
        .evaluateAll((es) =>
          es
            .filter((e) => e.getClientRects().length)
            .map((e) => ({
              label: e.textContent?.slice(0, 70) || e.name,
              w: e.getBoundingClientRect().width,
              h: e.getBoundingClientRect().height,
            })),
        );
      assert.deepEqual(
        targets.filter((t) => t.w < 44 || t.h < 44),
        [],
      );
      await page.screenshot({
        path: resolve(out, `principal-expanded-${width}.png`),
        fullPage: true,
      });
      await scan(`expanded-${width}`);
      rows.push({ role, width, default: normal, expanded });
    });
  for (const selected of ['Teacher', 'Student', 'Clerk', 'Staff'])
    for (const width of [320, 360, 390, 768, 1024, 1440])
      await check(
        `${selected} ${baseline ? 'unchanged' : 'current composition'} ${width}`,
        async () => {
          role = selected;
          await go(width);
          const body = await page.locator('.workspace-body').innerHTML(),
            normal = await geometry();
          assert(normal.scrollWidth <= width);
          if (baseline) {
            const old = baseline.rows.find((r) => r.role === role && r.width === width);
            assert.equal(hash(body), old.bodyHash, `${role} DOM changed`);
            assert.equal(normal.height, old.default.height);
            assert.equal(normal.bodyFont, old.default.bodyFont);
          }
          rows.push({ role, width, default: normal, bodyHash: hash(body) });
          await scan(`${role}-${width}`);
        },
      );
  role = 'Principal';
  await check('restricted, empty, unknown, unavailable and freshness states', async () => {
    for (const state of ['restricted', 'empty', 'unknown', 'mfa', 'expired', 'error', 'loading']) {
      variant = state;
      await go(320);
      if (['restricted', 'empty', 'unknown'].includes(state)) await conserve();
      if (state === 'restricted') {
        await expect(page.locator('.summary')).toHaveCount(2);
        await expect(
          page.getByText('Financial position and movements', { exact: true }),
        ).toHaveCount(0);
      }
      if (state === 'unknown')
        await expect(page.locator('.principal-detail-group[open]')).toHaveCount(1);
      if (state === 'mfa') {
        await expect(
          page.getByRole('link', { name: 'Verify authenticator', exact: true }),
        ).toHaveAttribute('href', '/account?stepUp=dashboard');
        await expect(page.locator('.summary')).toHaveCount(0);
      }
      if (state === 'expired')
        await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toHaveAttribute(
          'href',
          '/sign-in',
        );
      if (['mfa', 'expired', 'error', 'loading'].includes(state))
        await expect(page.locator('[data-task-href]')).toHaveCount(0);
      assert((await geometry()).scrollWidth <= 320);
      await scan(`state-${state}`);
      await page.screenshot({ path: resolve(out, `state-${state}-320.png`), fullPage: true });
    }
    variant = 'full';
  });
  await check('single refresh and applied date/section filters', async () => {
    await go();
    const before = reads.filter((r) => r.startsWith('/api/dashboard')).length;
    await page.getByRole('button', { name: 'Refresh overview', exact: true }).click();
    await page.getByRole('heading', { name: 'Items to review', exact: true }).waitFor();
    await page.waitForLoadState('networkidle');
    assert.equal(reads.filter((r) => r.startsWith('/api/dashboard')).length, before + 1);
    await page.locator('.principal-range > summary').press('Enter');
    await page.getByLabel('From local date', { exact: true }).fill('2026-11-01');
    await page.locator('.principal-advanced > summary').click();
    await page
      .getByLabel('Section reference (optional)', { exact: true })
      .fill('SYNTHETIC-SECTION');
    await page.getByRole('button', { name: 'Apply overview filters', exact: true }).click();
    await page.waitForURL('**/*from=2026-11-01*');
    await page.waitForLoadState('networkidle');
    assert.equal(new URL(page.url()).searchParams.get('sectionId'), 'SYNTHETIC-SECTION');
    await conserve();
  });
  await check('search fast Enter, clear, history and full pagination', async () => {
    await go();
    await page.getByLabel('Find a review item', { exact: true }).fill('SYNTHETIC-SOURCE-027');
    await page.getByLabel('Find a review item', { exact: true }).press('Enter');
    await expect(page.getByRole('status').filter({ hasText: '1 matching' })).toBeVisible();
    assert.equal(new URL(page.url()).searchParams.get('search'), 'SYNTHETIC-SOURCE-027');
    await conserve();
    await page.getByLabel('Find a review item', { exact: true }).fill('');
    await page.getByLabel('Find a review item', { exact: true }).press('Enter');
    await expect(page.getByRole('status').filter({ hasText: '27 matching' })).toBeVisible();
    await page.getByRole('button', { name: 'Next exceptions', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'page 2' })).toBeVisible();
    await conserve();
    await expect(page.getByRole('button', { name: 'Next exceptions', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: 'Previous exceptions', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'page 1' })).toBeVisible();
    await conserve();
    await page.goBack();
    await expect(page.getByRole('status').filter({ hasText: 'page 2' })).toBeVisible();
    await conserve();
  });
  await check('invalid dates stay discoverable and role UI follows authorized DTO', async () => {
    await go(390, 'from=2026-11-06&to=2026-11-05');
    await page.getByRole('alert').waitFor();
    await expect(page.locator('.principal-range')).toHaveAttribute('open', '');
    await go(390, 'role=Student');
    await conserve();
    await expect(
      page.getByRole('heading', { name: 'Needs your attention', exact: true }),
    ).toBeVisible();
  });
  await check('native disclosure keyboard and visible focus', async () => {
    await go();
    const s = page.locator('.principal-range > summary');
    await s.focus();
    await s.press('Enter');
    await expect(s).toBeFocused();
    await expect(page.locator('.principal-range')).toHaveAttribute('open', '');
    const a = page.locator('[data-task-href]').first();
    await a.focus();
    await expect(a).toBeFocused();
    assert.notEqual(await a.evaluate((el) => getComputedStyle(el).outlineStyle), 'none');
    await page.screenshot({ path: resolve(out, 'keyboard-focus-390.png'), fullPage: true });
  });
  await check('200% text and 200%/400% equivalent viewport reflow', async () => {
    for (const [width, text] of [
      [390, '200%'],
      [720, '100%'],
      [360, '100%'],
      [320, '200%'],
    ]) {
      await go(width);
      await expand();
      await page.evaluate((size) => (document.documentElement.style.fontSize = size), text);
      assert((await geometry()).scrollWidth <= width);
      await conserve();
      await scan(`reflow-${width}-${text}`);
    }
  });
  await check('reduced motion', async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await go();
    assert.equal(
      await page
        .locator('.principal-range > summary')
        .evaluate((e) => getComputedStyle(e).transitionDuration),
      '0s',
    );
    await conserve();
  });
  await check('MFA error/success refresh with synthetic session DTO only', async () => {
    verification = 'error';
    await go(390, 'view=account');
    await expect(
      page.getByRole('link', { name: 'Continue to Dashboard', exact: true }),
    ).toHaveCount(0);
    await page.getByLabel('Authenticator code', { exact: true }).fill('123456');
    await page
      .getByRole('button', { name: 'Verify again for a sensitive action', exact: true })
      .click();
    await expect(page.getByRole('alert')).toContainText('Invalid, expired or already-used');
    await expect(
      page.getByRole('link', { name: 'Continue to Dashboard', exact: true }),
    ).toHaveCount(0);
    await scan('mfa-invalid');
    verification = 'success';
    await page
      .getByRole('button', { name: 'Verify again for a sensitive action', exact: true })
      .click();
    await expect(
      page.getByRole('link', { name: 'Continue to Dashboard', exact: true }),
    ).toHaveAttribute('href', '/dashboard');
    await expect(
      page.getByRole('status').filter({ hasText: 'Authenticator verified.' }),
    ).toBeVisible();
    assert.equal(await page.evaluate(() => window.componentRefreshes), 1);
    await expect(page.getByLabel('Authenticator code', { exact: true })).toHaveValue('');
    await scan('mfa-success');
  });
  await page.waitForLoadState('networkidle');
  await context.close();
  assert.deepEqual(errors, []);
  assert.deepEqual(unexpected, []);
  assert.equal(realApiRequests, 0);
  await writeFile(
    resolve(out, 'results.json'),
    JSON.stringify(
      {
        complete: true,
        componentOnly: true,
        authenticatedAcceptance: false,
        otherRoleConservationVerified: !!baseline,
        rows,
        checks,
        scans,
        errors,
        unexpected,
        reads,
        interceptedMutations,
        realApiRequests,
        rejectedApiRequests,
        server: { address, port },
        browserVersion: browser.version(),
      },
      null,
      2,
    ) + '\n',
  );
  console.log(
    JSON.stringify({
      passed: checks.length,
      scans: scans.length,
      roleWidths: rows.length,
      realApiRequests,
      evidence: out,
    }),
  );
} catch (e) {
  await writeFile(
    resolve(out, 'results.json'),
    JSON.stringify(
      {
        complete: false,
        componentOnly: true,
        rows,
        checks,
        scans,
        errors,
        unexpected,
        realApiRequests,
        rejectedApiRequests,
        failure: String(e),
      },
      null,
      2,
    ),
  );
  throw e;
} finally {
  await browser?.close();
  await new Promise((r) => server.close(r));
}
