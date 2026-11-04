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
  ['--component-only', '--current-only', '--historical-comparison', '--preflight-only'],
  ['--evidence', '--baseline', '--baseline-sha256'],
);
assert(options.has('--component-only'), 'Explicit component-only review required');
assert.equal(
  Number(options.has('--current-only')) + Number(options.has('--historical-comparison')),
  1,
  'Choose exactly one explicit verification mode',
);
const historical = options.has('--historical-comparison');
const mode = historical ? 'historical-comparison' : 'current-only';
const out = await freshEvidence(options.get('--evidence'));
let previous;
let baselineIdentity = null;
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const baselineFiles = [
  'before/apps/erp/src/components/dashboard-workspace.tsx',
  'before/apps/erp/src/app/operational-polish.css',
  'browser-before/results.json',
];
async function baselineBytes(directory, name, expected) {
  assert(/^[a-f0-9]{64}$/i.test(expected), 'Baseline requires an independently supplied SHA-256');
  const path = resolve(directory, name);
  await localDirectory(dirname(path));
  const info = await lstat(path);
  assert(
    info.isFile() && !info.isSymbolicLink() && info.size <= 2 * 1024 * 1024,
    'Invalid synthetic baseline file',
  );
  const bytes = await readFile(path);
  assert.equal(
    digest(bytes),
    expected.toLowerCase(),
    'Synthetic baseline SHA-256 mismatch: ' + name,
  );
  return bytes;
}
if (historical) {
  assert(
    options.has('--baseline') && options.has('--baseline-sha256'),
    'Historical mode requires an explicit baseline and trusted manifest SHA-256',
  );
  const path = resolve(root, options.get('--baseline'));
  assert.equal(basename(path), 'baseline.json', 'Use the synthetic-only baseline bundle');
  const directory = dirname(path);
  const bytes = await baselineBytes(directory, 'baseline.json', options.get('--baseline-sha256'));
  const index = JSON.parse(bytes);
  assert.deepEqual(
    Object.keys(index).sort(),
    ['format', 'componentOnly', 'authenticatedAcceptance', 'files'].sort(),
  );
  assert.equal(index.format, 'scott-principal-synthetic-baseline-v1');
  assert.equal(index.componentOnly, true);
  assert.equal(index.authenticatedAcceptance, false);
  assert.deepEqual(
    Object.keys(index.files).sort(),
    [...baselineFiles].sort(),
    'Only three synthetic baseline files are allowed',
  );
  for (const name of baselineFiles) {
    const raw = await baselineBytes(directory, name, index.files[name]);
    if (name === 'browser-before/results.json') previous = JSON.parse(raw);
  }
  assert.equal(previous.complete, true);
  assert.equal(previous.componentOnly, true);
  assert.equal(previous.authenticatedAcceptance, false);
  assert.equal(previous.before, true);
  assert.equal(previous.realApiRequests, 0);
  assert.deepEqual(previous.errors, []);
  assert.deepEqual(previous.unexpected, []);
  assert.equal(previous.rows.length, 30);
  for (const role of ['Principal', 'Teacher', 'Student', 'Clerk', 'Staff'])
    for (const width of [320, 360, 390, 768, 1024, 1440]) {
      const matches = previous.rows.filter((row) => row.role === role && row.width === width);
      assert.equal(matches.length, 1, 'Missing or duplicate baseline role/width');
      const row = matches[0];
      for (const key of ['width', 'scrollWidth', 'height', 'firstTaskY', 'firstReviewY'])
        assert(Number.isFinite(row.default[key]), 'Invalid baseline geometry: ' + key);
      assert(
        role === 'Principal'
          ? Number.isFinite(row.default.firstQueueY)
          : row.default.firstQueueY === null,
        'Baseline queue geometry must match the role-specific synthetic fixture',
      );
      assert.equal(typeof row.default.bodyFont, 'string');
      if (role !== 'Principal')
        assert(/^[a-f0-9]{64}$/.test(row.bodyHash), 'Baseline DOM hash missing');
    }
  baselineIdentity = { manifestSha256: digest(bytes), files: index.files };
} else {
  assert(
    !options.has('--baseline') && !options.has('--baseline-sha256'),
    'Current-only mode must not load baseline evidence',
  );
}
if (options.has('--preflight-only')) {
  console.log(
    JSON.stringify({ preflight: true, outputCreated: false, mode, baselineIdentity, out }),
  );
  process.exit(0);
}
const require = createRequire(resolve(erp, 'package.json'));
const { build } = require(
  require.resolve('esbuild', { paths: [dirname(require.resolve('tsx/package.json'))] }),
);
const { chromium, expect } = require('@playwright/test');
await mkdir(out, { recursive: false, mode: 0o700 });
const navigation = `import{useSyncExternalStore}from'react';const subscribe=cb=>{addEventListener('popstate',cb);return()=>removeEventListener('popstate',cb)};export const usePathname=()=>useSyncExternalStore(subscribe,()=>location.pathname,()=>'/dashboard');export const useSearchParams=()=>new URLSearchParams(useSyncExternalStore(subscribe,()=>location.search,()=>''));export const useRouter=()=>({push:u=>{window.componentNavigations.push(u);history.pushState(null,'',u);dispatchEvent(new PopStateEvent('popstate'))},replace:u=>{history.replaceState(null,'',u);dispatchEvent(new PopStateEvent('popstate'))},refresh:()=>{}});`;
const entry = `import React from'react';import{createRoot}from'react-dom/client';import Layout from'${resolve(erp, 'src/app/layout.tsx')}';import{WorkspaceShell}from'${resolve(erp, 'src/components/workspace-shell.tsx')}';import{DashboardWorkspace}from'${resolve(erp, 'src/components/dashboard-workspace.tsx')}';import{simpleAccount}from'${resolve(erp, 'tests/presentation/simple-fixtures.ts')}';import{studentAccount}from'${resolve(erp, 'tests/presentation/student-fixtures.ts')}';import{clerkAccount}from'${resolve(erp, 'tests/presentation/clerk-fixtures.ts')}';import{staffAccount}from'${resolve(erp, 'tests/presentation/staff-fixtures.ts')}';const p=new URLSearchParams(location.search),role=p.get('fixtureRole')??'Principal',me=role==='Student'?studentAccount():role==='Clerk'?clerkAccount():role==='Staff'?staffAccount():simpleAccount(role);window.componentNavigations=[];createRoot(document).render(<Layout><title>Principal hierarchy component review</title><p className="status">LOCAL COMPONENT REVIEW — Synthetic data. No authenticated session, database or real transactions.</p><WorkspaceShell me={me} title="Dashboard" eyebrow="SYNTHETIC COMPONENT REVIEW"><DashboardWorkspace roles={me.roles} actions={me.actions} userId={me.id} today="2026-11-03"/></WorkspaceShell></Layout>);`;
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
  reads = [];
let browser,
  role = 'Principal',
  variant = 'full';
const hash = (text) => createHash('sha256').update(text).digest('hex');
async function check(name, run) {
  activeCheck = name;
  await run();
  checks.push({ name, passed: true });
}
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true });
  const context = await browser.newContext({ deviceScaleFactor: 1 });
  await context.route('**/*', async (route) => {
    const req = route.request(),
      u = new URL(req.url()),
      endpoint = u.pathname.replace(/\/$/, '');
    if (u.origin !== origin) {
      unexpected.push('foreign origin');
      return route.abort();
    }
    if (!u.pathname.startsWith('/api/')) return route.continue();
    if (req.method() !== 'GET') {
      unexpected.push('mutation:' + endpoint);
      return route.abort();
    }
    reads.push(endpoint + u.search);
    let data;
    if (endpoint === '/api/dashboard') {
      const q = u.searchParams;
      if (variant === 'error' || (q.get('from') && q.get('to') && q.get('from') > q.get('to')))
        return route.fulfill({
          status: 400,
          json: {
            ok: false,
            error: { message: 'Synthetic invalid overview range. Correct the overview filters.' },
          },
        });
      if (variant === 'loading') await new Promise((r) => setTimeout(r, 2000));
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
    await page.goto(`${origin}/dashboard?fixtureRole=${role}&${query}`);
    if (variant === 'error') await page.getByRole('alert').waitFor();
    else if (variant === 'loading')
      await page.getByRole('status').filter({ hasText: 'Loading authorized sources' }).waitFor();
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
    if (role === 'Teacher')
      await page
        .getByRole('heading', { name: 'Published teaching context', exact: true })
        .waitFor();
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
      const y = (el) => (el ? el.getBoundingClientRect().top + scrollY : null);
      return {
        width: innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
        firstTaskY: y(document.querySelector('.dashboard-tasks a')),
        firstQueueY: y(
          [...document.querySelectorAll('.summary')]
            .find((el) => el.querySelector('h3')?.textContent === 'Pending fee approvals')
            ?.querySelector('a'),
        ),
        firstReviewY: y(document.querySelector('.table-wrap tbody tr a')),
        bodyFont: getComputedStyle(document.querySelector('.workspace-body')).fontFamily,
      };
    });
  }
  async function expandAll() {
    // Fully expanded means every dashboard disclosure, including More tasks and the tour.
    // Leave the independent navigation sidebar in its matching default state.
    for (const detail of await page.locator('.dashboard-workspace details').all()) {
      if (!(await detail.evaluate((el) => el.open)))
        await detail.locator(':scope > summary').click();
    }
  }
  async function conserve() {
    const actual = await page.locator('.summary').evaluateAll((es) =>
      es.map((el) => ({
        label: el.querySelector('h3').textContent,
        value: el.querySelector('strong').textContent,
        basis: el.querySelector('p').textContent,
        href: el.querySelector('a').getAttribute('href'),
      })),
    );
    assert.deepEqual(
      actual.map((x) => JSON.stringify([x.label, x.value, x.basis, x.href])).sort(),
      fixture
        .principalOverview(variant, new URL(page.url()).search)
        .cards.map((x) => JSON.stringify([x.label, x.value, x.basis, x.href]))
        .sort(),
    );
  }
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await check(`full-density default and expanded ${width}`, async () => {
      await go(width);
      await conserve();
      const normal = await geometry();
      assert(normal.scrollWidth <= width);
      await page.screenshot({
        path: resolve(out, `principal-default-${width}.png`),
        fullPage: true,
      });
      await page.screenshot({
        path: resolve(out, `principal-first-screen-${width}.png`),
        fullPage: false,
      });
      {
        // Current functional assertions run in both explicit modes.
        assert(normal.firstQueueY < normal.firstReviewY);
        await expect(page.locator('.principal-filter-disclosure')).not.toHaveAttribute('open', '');
        await expect(
          page.getByText('Current operational queues; independent of selected dates.', {
            exact: true,
          }),
        ).toBeVisible();
        await scan(`default-${width}`);
      }
      await expandAll();
      await conserve();
      const expanded = await geometry();
      assert(expanded.scrollWidth <= width);
      await page.screenshot({
        path: resolve(out, `principal-expanded-${width}.png`),
        fullPage: true,
      });
      rows.push({ role, width, default: normal, expanded });
      {
        // Current functional assertions run in both explicit modes.
        await expect(page.locator('.principal-detail-group[open]')).toHaveCount(6);
        const targets = await page
          .locator(
            '.principal-experience summary, .principal-experience button, .principal-experience input, .principal-experience select, .principal-experience .summary a',
          )
          .evaluateAll((es) =>
            es
              .filter((el) => el.getClientRects().length)
              .map((el) => ({
                w: el.getBoundingClientRect().width,
                h: el.getBoundingClientRect().height,
              })),
          );
        assert(targets.every((t) => t.w >= 44 && t.h >= 44));
        await scan(`expanded-${width}`);
      }
    });
  }
  // Current-only verifies each real role; historical mode additionally enforces exact conservation.
  for (const selected of ['Teacher', 'Student', 'Clerk', 'Staff'])
    for (const width of [320, 360, 390, 768, 1024, 1440]) {
      await check(
        `${selected} ${historical ? 'unchanged' : 'current composition'} ${width}`,
        async () => {
          role = selected;
          await go(width);
          const body = await page.locator('.workspace-body').innerHTML(),
            normal = await geometry();
          rows.push({ role, width, default: normal, bodyHash: hash(body) });
          assert(normal.scrollWidth <= width);
          await page.screenshot({
            path: resolve(out, `${role.toLowerCase()}-${width}.png`),
            fullPage: true,
          });
          if (historical) {
            const old = previous.rows.find((x) => x.role === role && x.width === width);
            assert.equal(hash(body), old.bodyHash, `${role} DOM must be unchanged`);
            assert.deepEqual(
              normal,
              old.default,
              `${role} geometry and typography must be unchanged`,
            );
          }
          await scan(`${role}-${width}`);
        },
      );
    }
  role = 'Principal';
  {
    // Current functional assertions run in both explicit modes.
    await check('restricted, unknown, empty, error and loading states', async () => {
      for (const state of ['restricted', 'unknown', 'empty', 'error', 'loading']) {
        variant = state;
        await go(320);
        if (state === 'restricted' || state === 'unknown' || state === 'empty') await conserve();
        if (state === 'restricted') {
          await expect(page.locator('.summary')).toHaveCount(2);
          await expect(
            page.getByText('Financial position and movements', { exact: true }),
          ).toHaveCount(0);
        }
        if (state === 'unknown') {
          const group = page
            .locator('.principal-detail-group')
            .filter({ hasText: 'Other authorized summaries' });
          await expect(group).toHaveAttribute('open', '');
          await expect(group.getByText('Not configured', { exact: true })).toBeVisible();
        }
        if (state === 'empty') {
          await expect(
            page.getByText('No summary grants configured for this role.', { exact: true }),
          ).toBeVisible();
          await expect(page.locator('.table-wrap tbody tr')).toHaveCount(0);
        }
        if (state === 'error' || state === 'loading')
          await expect(page.locator('.summary')).toHaveCount(0);
        assert((await geometry()).scrollWidth <= 320);
        await scan(`state-${state}`);
        await page.screenshot({ path: resolve(out, `state-${state}-320.png`), fullPage: true });
      }
      variant = 'full';
    });
    await check(
      'single refresh, native filters, applied context and invalid-range discovery',
      async () => {
        await go(390);
        const beforeReads = reads.filter((r) => r.startsWith('/api/dashboard')).length;
        await page.getByRole('button', { name: 'Refresh overview', exact: true }).click();
        await page.getByRole('heading', { name: 'Principal overview', exact: true }).waitFor();
        assert.equal(reads.filter((r) => r.startsWith('/api/dashboard')).length, beforeReads + 1);
        const summary = page.locator('.principal-filter-disclosure > summary');
        await summary.focus();
        await summary.press('Enter');
        await expect(summary).toBeFocused();
        await page.getByLabel('From local date', { exact: true }).fill('2026-11-01');
        await page
          .getByLabel('Section ID (optional)', { exact: true })
          .fill('SYNTHETIC-SECTION-LONG-SCOPE');
        await page.getByRole('button', { name: 'Apply overview filters', exact: true }).click();
        await expect(
          page.getByText(
            '2026-11-01 through 2026-11-03 · Asia/Karachi. Synthetic local records only.',
            { exact: true },
          ),
        ).toBeVisible();
        await summary.click();
        await expect(page.locator('.principal-filter-disclosure')).not.toHaveAttribute('open', '');
        await expect(
          page.getByText('Selected role: Principal · Section: SYNTHETIC-SECTION-LONG-SCOPE', {
            exact: true,
          }),
        ).toBeVisible();
        await summary.click();
        await page.getByLabel('From local date', { exact: true }).fill('2026-11-04');
        await page.getByRole('button', { name: 'Apply overview filters', exact: true }).click();
        await expect(page.getByRole('alert')).toContainText('Correct the overview filters');
        await expect(page.locator('.principal-filter-disclosure')).toHaveAttribute('open', '');
        await expect(page.getByLabel('From local date', { exact: true })).toBeVisible();
        await page.screenshot({ path: resolve(out, 'invalid-filters-390.png'), fullPage: true });
        await scan('invalid-filters');
        await page.getByLabel('From local date', { exact: true }).fill('2026-11-01');
        await page.getByRole('button', { name: 'Apply overview filters', exact: true }).click();
        await page.getByRole('heading', { name: 'Principal overview', exact: true }).waitFor();
      },
    );
    await check(
      'Task 04 fast Enter, history, clear and unchanged server pagination/order',
      async () => {
        await go(390);
        const original = fixture.principalOverview();
        assert.deepEqual(
          await page.locator('.table-wrap tbody tr td:nth-child(2)').allTextContents(),
          original.exceptions.map((e) => e.id),
        );
        await page.getByRole('button', { name: 'Next exceptions', exact: true }).click();
        await expect(
          page.getByRole('status').filter({ hasText: '27 matching exceptions · page 2' }),
        ).toBeVisible();
        assert.deepEqual(
          await page.locator('.table-wrap tbody tr td:nth-child(2)').allTextContents(),
          fixture.principalOverview('full', 'page=2').exceptions.map((e) => e.id),
        );
        const search = page.getByLabel('Search exception label or source ID', { exact: true });
        await search.fill('SOURCE-001');
        await search.press('Enter');
        await expect(
          page.getByRole('status').filter({ hasText: '1 matching exceptions · page 1' }),
        ).toBeVisible();
        const count = (await page.evaluate(() => window.componentNavigations)).length;
        await search.press('Enter');
        await page.waitForTimeout(400);
        assert.equal((await page.evaluate(() => window.componentNavigations)).length, count);
        assert.equal(new URL(page.url()).searchParams.has('page'), false);
        await page.screenshot({ path: resolve(out, 'search-review-390.png'), fullPage: true });
        await search.fill('');
        await search.press('Enter');
        await expect(
          page.getByRole('status').filter({ hasText: '27 matching exceptions · page 1' }),
        ).toBeVisible();
        await page.goBack();
        await expect(search).toHaveValue('SOURCE-001');
        await page.goForward();
        await expect(search).toHaveValue('');
      },
    );
    await check('keyboard disclosures, tasks, focus and table scrolling', async () => {
      await go(320);
      const more = page.locator('.dashboard-more-tasks > summary');
      await more.focus();
      await more.press('Enter');
      const taskHrefs = await page
        .locator('.dashboard-tasks a')
        .evaluateAll((es) => es.map((el) => el.getAttribute('href')).sort());
      assert.deepEqual(
        taskHrefs,
        [...fixture.principalOverview().journeys.map((j) => j.href), '/account'].sort(),
      );
      const detail = page.locator('.principal-detail-group > summary').first();
      await detail.focus();
      await detail.press('Space');
      await expect(detail).toBeFocused();
      await expect(detail.locator('..')).toHaveAttribute('open', '');
      await detail.press('Tab');
      await page.keyboard.press('Shift+Tab');
      assert(await detail.evaluate((el) => getComputedStyle(el).outlineStyle !== 'none'));
      await page.screenshot({ path: resolve(out, 'keyboard-focus-320.png'), fullPage: true });
      await detail.press('Enter');
      await expect(detail.locator('..')).not.toHaveAttribute('open', '');
      const table = page.getByRole('region', { name: 'Items to review', exact: true });
      await table.focus();
      await table.press('ArrowRight');
      await expect.poll(() => table.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
      await page.screenshot({ path: resolve(out, 'review-table-scroll-320.png'), fullPage: true });
    });
    await check('200% text and 200%/400% equivalent viewport reflow', async () => {
      for (const [width, text] of [
        [390, '200%'],
        [720, '100%'],
        [360, '100%'],
        [320, '200%'],
      ]) {
        await go(width);
        await expandAll();
        await page.evaluate((size) => {
          document.documentElement.style.fontSize = size;
        }, text);
        assert((await geometry()).scrollWidth <= width);
        await conserve();
        await scan(`reflow-${width}-${text}`);
        await page.screenshot({
          path: resolve(out, `reflow-${width}-${text.replace('%', '')}.png`),
          fullPage: true,
        });
      }
    });
    await check(
      'reduced motion, role presentation follows returned DTO not requested role',
      async () => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await go(390, 'role=Student');
        await expect(
          page.getByRole('heading', { name: 'Needs attention', exact: true }),
        ).toBeVisible();
        const summary = page.locator('.principal-filter-disclosure > summary');
        await summary.click();
        assert.equal(await summary.evaluate((el) => getComputedStyle(el).transitionDuration), '0s');
        await conserve();
      },
    );
    if (historical)
      for (const row of rows.filter((r) => r.role === 'Principal')) {
        const old = previous.rows.find((r) => r.role === 'Principal' && r.width === row.width);
        assert(row.default.firstQueueY < old.default.firstQueueY);
        assert(row.default.firstReviewY < old.default.firstReviewY);
        assert(row.default.height < old.default.height);
      }
  }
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
        before: false,
        verificationMode: mode,
        historicalConservationVerified: historical,
        baselineIdentity,
        rows,
        checks,
        scans,
        errors,
        unexpected,
        reads,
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
      verificationMode: mode,
      historicalConservationVerified: historical,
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
        before: false,
        verificationMode: mode,
        historicalConservationVerified: false,
        baselineIdentity,
        rows,
        checks,
        scans,
        errors,
        unexpected,
        realApiRequests,
        rejectedApiRequests,
        failure: String(error),
      },
      null,
      2,
    ) + '\n',
  );
  throw error;
} finally {
  await browser?.close();
  await new Promise((r) => server.close(r));
}
