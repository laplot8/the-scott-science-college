import { test, expect } from '@playwright/test';
import mongoose from 'mongoose';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { historicRedirects } from '../../src/lib/seo/redirects';
const origin = process.env.SCOTT_QUALITY_ORIGIN ?? 'http://localhost:4100';
const require = createRequire(import.meta.url),
  output = resolve(process.env.SCOTT_QUALITY_EVIDENCE_DIR ?? '../../docs/evidence/phase-23');
const routes = [
  '/',
  '/about',
  '/academics',
  '/admissions',
  '/admissions/apply',
  '/admissions/track',
  '/news',
  '/gallery',
  '/contact',
  '/faculty',
  '/careers',
  '/report-a-problem',
  '/report-a-problem/follow-up',
  '/faq',
  '/privacy',
  '/terms',
  '/studio',
  '/news/synthetic-quality-news',
  '/careers/synthetic-quality-role',
];
test.beforeAll(async () => {
  await mkdir(output, { recursive: true });
  const db = await mongoose.createConnection(process.env.SCOTT_QUALITY_URI!).asPromise();
  const approval = {
    state: 'published',
    needsVerification: false,
    developmentOnly: false,
    approvedAt: new Date(),
    approvedBy: new mongoose.Types.ObjectId(),
    publishedAt: new Date(Date.now() - 60000),
    sourceReference: 'Synthetic isolated quality fixture only',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  for (const [collection, record] of [
    [
      'newsarticles',
      {
        ...approval,
        title: 'Synthetic quality news',
        slug: 'synthetic-quality-news',
        body: 'Synthetic editorial article for local acceptance only.',
        excerpt: 'Synthetic editorial article for local acceptance only.',
        newsType: 'college-news',
        authorLabel: 'Synthetic editorial reviewer',
        authorKind: 'Person',
        richBody: [],
      },
    ],
    [
      'programs',
      {
        ...approval,
        title: 'Synthetic quality program',
        slug: 'synthetic-quality-program',
        description: 'Synthetic local program information for acceptance only.',
        summary: 'Synthetic local program overview for acceptance only.',
        category: 'intermediate',
        intakeStatus: 'closed',
        subjects: [],
        combinations: [],
        studyGoals: [],
        pathways: [],
        facilities: [],
        faqs: [],
      },
    ],
    [
      'vacancies',
      {
        ...approval,
        title: 'Synthetic quality role',
        slug: 'synthetic-quality-role',
        recruitmentStatus: 'open',
        closesAt: new Date(Date.now() + 86400000),
        category: 'academic',
        employmentType: 'contract',
        location: 'Synthetic local campus',
        summary: 'Synthetic local vacancy for acceptance checks only.',
        description: 'Synthetic local role responsibilities for acceptance only.',
        requirements: ['Synthetic qualification'],
      },
    ],
  ] as const)
    await db
      .collection(collection)
      .updateOne({ slug: record.slug }, { $setOnInsert: record }, { upsert: true });
  await db.close();
});
test('all public routes have unique metadata, semantics, responsive layouts and accessible controls', async ({
  page,
}, info) => {
  const titles = new Set(),
    results = [];
  for (const path of routes) {
    await page.addInitScript(() => {
      window.addEventListener('securitypolicyviolation', (event) => {
        document.documentElement.dataset.cspViolation = event.violatedDirective;
      });
    });
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await expect(page.locator('main h1'), path).toHaveCount(1);
    const title = await page.title();
    expect(await page.locator('html').getAttribute('data-csp-violation'), path).toBeNull();
    expect(titles.has(title), `${path}: duplicate ${title}`).toBe(false);
    titles.add(title);
    expect(await page.locator('meta[name=description]').getAttribute('content'), path).toBeTruthy();
    expect(
      new URL((await page.locator('link[rel=canonical]').getAttribute('href'))!).href,
      path,
    ).toBe(new URL(path, origin).href);
    await expect(page.locator('meta[property="og:title"]'), path).toHaveCount(1);
    await expect(page.locator('meta[name="twitter:card"]'), path).toHaveCount(1);
    await expect(page.locator('meta[name=robots]'), path).toHaveAttribute('content', /noindex/);
    const widths =
      process.env.SCOTT_RELEASE_MATRIX === '1' ? [360, 390, 768, 1024, 1440] : [390, 1440];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `${path} ${width}`,
      ).toBe(true);
      await page.screenshot({
        path: `${output}/${info.project.name}-${path.replaceAll('/', '_') || 'home'}-${width}.png`,
        fullPage: true,
      });
    }
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const violations = await page.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
        })
      ).violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) })),
    );
    expect(violations, path).toEqual([]);
    results.push({ path, title, axeViolations: violations.length });
  }
  await writeFile(`${output}/${info.project.name}-pages.json`, JSON.stringify(results, null, 2));
});
test('internal crawler, exact redirects, missing pages and image/icon responses', async ({
  page,
  request,
}, info) => {
  const pending = [...routes],
    seen = new Set<string>(),
    broken: unknown[] = [],
    external = new Set<string>();
  while (pending.length) {
    const path = pending.shift()!;
    if (seen.has(path)) continue;
    seen.add(path);
    if (path === '/portal') {
      const response = await request.get(path, { maxRedirects: 0 });
      if (![200, 307, 308].includes(response.status())) {
        broken.push({ path, status: response.status() });
      }
      continue;
    }
    const response = await page.goto(path);
    if (response?.status() !== 200) {
      broken.push({ path, status: response?.status() });
      continue;
    }
    for (const href of await page
      .locator('a[href]')
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href')!))) {
      const url = new URL(href, origin + path);
      if (url.origin !== origin) {
        external.add(url.protocol);
        continue;
      }
      if (
        url.hash &&
        url.pathname === path &&
        !(await page
          .locator(`[id="${decodeURIComponent(url.hash.slice(1)).replaceAll('"', '')}" ]`)
          .count())
      )
        broken.push({ path, missingAnchor: url.hash });
      if (!url.pathname.startsWith('/api/') && !seen.has(url.pathname)) pending.push(url.pathname);
    }
    if (seen.size > 100) throw new Error('Crawler bound exceeded.');
  }
  expect(broken).toEqual([]);
  for (const [source, destination] of historicRedirects) {
    const response = await request.get(source, { maxRedirects: 0 });
    expect(response.status(), source).toBe(308);
    expect(new URL(response.headers().location, origin).pathname).toBe(destination);
  }
  expect((await request.get('/about/', { maxRedirects: 0 })).status()).toBe(308);
  for (const path of [
    '/missing-quality-page',
    '/index/unknown',
    '/index/result',
    '/news/unpublished',
    '/careers/closed',
    '/academics/private',
  ])
    expect((await request.get(path)).status(), path).toBe(404);
  expect((await request.get('/icon.svg')).status()).toBe(200);
  expect((await request.get('/apple-icon')).status()).toBe(200);
  expect((await request.get('/opengraph-image')).status()).toBe(200);
  for (const path of [
    '/news?q=science',
    '/academics?category=intermediate',
    '/gallery?page=2',
    '/faculty?q=synthetic',
    '/careers?category=academic',
  ]) {
    await page.goto(path);
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
    expect(new URL((await page.locator('link[rel=canonical]').getAttribute('href'))!).search).toBe(
      '',
    );
  }
  await writeFile(
    `${output}/${info.project.name}-crawler.json`,
    JSON.stringify(
      {
        paths: [...seen],
        unexpectedBroken: broken,
        externalProtocols: [...external],
        redirects: historicRedirects.length,
      },
      null,
      2,
    ),
  );
});
test('keyboard menu, skip link, reduced motion, 200 percent reading and history navigation', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto('/');
  await page.keyboard.press('Tab');
  // Windows WebKit's default full keyboard access omits links. Exercise activation
  // after explicit focus there; retain native Tab discovery in Chromium/Firefox.
  if (info.project.name === 'webkit')
    await page.getByRole('link', { name: 'Skip to content' }).focus();
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  await page.getByRole('button', { name: 'Open menu' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Main navigation' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeFocused();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/contact');
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto('/faq');
  await page.goto('/about');
  await page.goBack();
  await expect(page).toHaveURL(/\/faq$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/about$/);
  await page.reload();
  await expect(page.locator('main h1')).toHaveCount(1);
});
