import { expect, test, type Page, type APIRequestContext } from '@playwright/test';
import mongoose from 'mongoose';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { hashPassword } from '../../src/lib/auth/crypto';
import type { EditorNews } from '../../src/services/news-editor';
import type { NewsDraft } from '../../src/lib/content/news';
import { newsDraftSchema, karachiInput } from '../../src/lib/content/news';
const require = createRequire(import.meta.url);
const output = resolve(process.env.SCOTT_NEWS_EVIDENCE_DIR ?? '../../docs/evidence/phase-05-06');
const password = 'Synthetic-browser-fixture-password-only';
const adminEmail = 'news-admin@example.test';
const editorEmail = 'news-editor@example.test';
const origin = { Origin: 'http://localhost:3100' };
let db: mongoose.Connection;
let sampleSlug = '';
let adminId: mongoose.Types.ObjectId;
async function login(request: APIRequestContext, email = adminEmail) {
  const response = await request.post('/api/auth/login', {
    headers: origin,
    data: { email, password },
  });
  expect(response.status()).toBe(200);
}
function payload(record: EditorNews) {
  const { id, version, state, needsVerification, scheduled, ...fields } = record;
  void id;
  void state;
  void needsVerification;
  void scheduled;
  return { ...fields, version };
}
async function create(request: APIRequestContext, slug: string, extra: Partial<NewsDraft> = {}) {
  const response = await request.post('/api/editor/news', {
    headers: origin,
    data: newsDraftSchema.parse({
      title: `Synthetic test: ${slug}`,
      slug,
      body: 'Synthetic science browser test. This is not an official college announcement.\n\nPhysics discovery fixture.',
      excerpt: 'Synthetic test content in an isolated database.',
      sourceReference: 'Synthetic test approval only, not college approval',
      developmentOnly: false,
      publishedAt: new Date(Date.now() - 60000).toISOString(),
      ...extra,
    }),
  });
  expect(response.status()).toBe(201);
  return (await response.json()).data as EditorNews;
}
async function approve(request: APIRequestContext, record: EditorNews) {
  const response = await request.patch(`/api/editor/news/${record.id}`, {
    headers: origin,
    data: { ...payload(record), action: 'publish', confirmAccuracy: true },
  });
  expect(response.status()).toBe(200);
  return (await response.json()).data as EditorNews;
}
async function axeCheck(page: Page) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => {
    document.getAnimations?.().forEach((a) => {
      try {
        a.finish();
      } catch {
        // Infinite animations cannot be finished.
      }
    });
  });
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const results = await page.evaluate(
    async () =>
      (
        await window.axe.run(document.querySelector('main')!, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
        })
      ).violations,
  );
  expect(results.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) }))).toEqual([]);
}
test.describe.serial('isolated About and News browser acceptance', () => {
  const hydrationErrors = new WeakMap<Page, string[]>();
  test.beforeEach(async ({ page }) => {
    const errors: string[] = [];
    hydrationErrors.set(page, errors);
    page.on('console', (message) => {
      if (/hydration|hydrated/i.test(message.text())) errors.push(message.text());
    });
  });
  test.afterEach(async ({ page }) => {
    expect(hydrationErrors.get(page) ?? []).toEqual([]);
  });
  test.beforeAll(async () => {
    await mkdir(output, { recursive: true });
    const uri = process.env.SCOTT_NEWS_TEST_URI!;
    expect(uri).toMatch(/\/scott_news_e2e_/);
    db = await mongoose.createConnection(uri).asPromise();
    adminId = new mongoose.Types.ObjectId();
    await db.collection('editorialusers').insertMany([
      {
        _id: adminId,
        email: adminEmail,
        displayName: 'Synthetic test admin',
        role: 'Admin',
        passwordHash: await hashPassword(password),
        enabled: true,
      },
      {
        email: editorEmail,
        displayName: 'Synthetic test editor',
        role: 'Editor',
        passwordHash: await hashPassword(password),
        enabled: true,
      },
    ]);
  });
  test.afterAll(async () => {
    // Preserve all fixture content for inspection, but revoke fixture logins.
    await db
      .collection('editorialusers')
      .updateMany({ email: { $in: [adminEmail, editorEmail] } }, { $set: { enabled: false } });
    await db.close();
  });
  test('About and empty News fit all required widths, expose real links and accurate metadata', async ({
    page,
    request,
  }) => {
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ['/about', '/news']) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        await page.screenshot({
          path: `${output}/${path.slice(1)}-empty-${width}.png`,
          fullPage: true,
          caret: 'initial',
        });
      }
    }
    await page.goto('/about');
    await expect(page.locator('main')).not.toContainText('10+');
    await expect(page.locator('main')).not.toContainText('2020');
    const data = JSON.parse(
      (await page.locator('main script[type="application/ld+json"]').textContent()) ?? '{}',
    );
    expect(data['@type']).toBe('AboutPage');
    expect(data.mainEntity).toBeUndefined();
    for (const href of ['/academics', '/faculty', '/contact'])
      expect((await request.get(href)).status()).toBe(200);
    await page.getByRole('link', { name: 'Our story', exact: true }).click();
    await expect(page).toHaveURL(/#story$/);
    await axeCheck(page);
    await page.goto('/news');
    await axeCheck(page);
    await page.getByLabel('Search news').fill('unknownkeyword');

    await expect(page).toHaveURL(/q=unknownkeyword/);
    await expect(page.getByText('No matching news found.', { exact: true })).toBeVisible();
  });
  test('editor UI creates, reviews, approves, schedules and archives while draft URLs stay private', async ({
    page,
    request,
  }) => {
    expect((await request.get('/api/editor/news')).status()).toBe(401);
    await page.goto('/studio');
    await page.getByLabel('Email', { exact: true }).fill(adminEmail);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Welcome, Synthetic test admin.' }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Open news desk' }).click();
    await page.getByRole('link', { name: 'Create article' }).click();
    await page.getByLabel('Article title').fill('Synthetic test: browser workflow');
    await page.getByLabel('URL slug').fill('browser-workflow');
    await page.getByLabel('Short excerpt').fill('A synthetic browser workflow test.');
    await page
      .getByLabel('Article text')
      .fill('Synthetic fixture, not an official announcement.\n\nPhysics discovery.');
    await page
      .getByLabel('Source / college approval reference')
      .fill('Synthetic fixture approval, isolated database');
    await page.getByLabel('Development/test content (cannot be published)').uncheck();
    await page
      .getByLabel('Publication date & time', { exact: true })
      .fill(karachiInput(new Date(Date.now() - 60000).toISOString()));
    await page.route('**/api/editor/news', (route) => route.abort());
    await page.getByRole('button', { name: 'Save draft', exact: true }).click();
    await expect(page.locator('.editor-workspace').getByRole('alert')).toContainText(
      'Unable to reach the service. Your entries remain here.',
    );
    await page.screenshot({
      path: `${output}/studio-save-error.png`,
      fullPage: true,
      caret: 'initial',
    });
    await expect(page.getByLabel('Article title')).toHaveValue('Synthetic test: browser workflow');
    await page.unroute('**/api/editor/news');
    await page.getByRole('button', { name: 'Save draft', exact: true }).click();
    await expect(page).toHaveURL(/\/studio\/news\/[a-f0-9]{24}$/);
    await expect(page.getByRole('status')).toContainText('Draft saved.');
    const privateHtml = await (await request.get('/news/browser-workflow')).text();
    expect(privateHtml).not.toContain('A synthetic browser workflow test.');
    await page.getByRole('button', { name: 'Send for review' }).click();
    await expect(page.getByRole('status')).toContainText('administrator review');
    await page.getByLabel('I have verified the facts', { exact: false }).check();
    await page.getByRole('button', { name: 'Approve & publish / schedule' }).click();
    await expect(page.getByRole('status')).toContainText('Publication approved');
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({
        path: `${output}/studio-published-${width}.png`,
        fullPage: true,
        caret: 'initial',
      });
    }
    await axeCheck(page);
    expect(await (await request.get('/news/browser-workflow')).text()).toContain(
      'A synthetic browser workflow test.',
    );
    await page
      .getByLabel('Publication date & time', { exact: true })
      .fill(karachiInput(new Date(Date.now() + 86400000).toISOString()));
    await page.getByLabel('I have verified the facts', { exact: false }).check();
    await page.getByRole('button', { name: 'Approve & publish / schedule' }).click();
    await expect(page.getByRole('status')).toContainText('Publication approved');
    await expect(page.locator('.editor-status')).toContainText('Scheduled');
    expect(await (await request.get('/news/browser-workflow')).text()).not.toContain(
      'A synthetic browser workflow test.',
    );
    await page.getByRole('button', { name: 'Archive article' }).click();
    await expect(page.getByRole('status')).toContainText('Article archived');
    await page.setViewportSize({ width: 390, height: 900 });
    await page.screenshot({
      path: `${output}/studio-archived-mobile.png`,
      fullPage: true,
      caret: 'initial',
    });
    expect(await db.collection('newsarticles').findOne({ slug: 'browser-workflow' })).toMatchObject(
      { state: 'archived' },
    );
  });
  test('CMS publications drive indexed search, categories, pinned/featured content and real article pages', async ({
    page,
    request,
  }) => {
    await login(request);
    await login(page.request);
    await page.goto('/studio/news');
    await page.locator('.category-editor summary').click();
    await page.getByLabel('Category name').fill('Synthetic science category');
    await page.getByLabel('Category slug').fill('synthetic-science');
    await page.getByLabel('Category approval reference').fill('Synthetic category approval');
    await page.getByLabel('I confirm the college has approved this category.').check();
    await page.getByRole('button', { name: 'Add category', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Approved category added.');
    const categories = (await (await request.get('/api/editor/news/categories')).json()).data as {
      id: string;
      slug: string;
    }[];
    const categoryId = categories.find((v) => v.slug === 'synthetic-science')!.id;
    for (let i = 0; i < 8; i++) {
      const record = await create(request, `physics-browser-${i}`, {
        newsType: i < 5 ? 'academic' : 'events',
        categoryId,
        featured: i === 0,
      });
      await approve(request, record);
    }
    sampleSlug = 'physics-browser-0';
    const notice = await create(request, 'pinned-test-notice', {
      newsType: 'notices',
      pinned: true,
    });
    await approve(request, notice);
    const future = await create(request, 'future-test', {
      publishedAt: new Date(Date.now() + 86400000).toISOString(),
    });
    await approve(request, future);
    const result = await request.get(
      '/api/news?q=physics&type=academic&category=synthetic-science&page=2&limit=2',
    );
    expect(result.status()).toBe(200);
    const data = (await result.json()).data;
    expect(data.total).toBe(5);
    expect(data.items).toHaveLength(2);
    expect(data.pages).toBe(3);
    expect(JSON.stringify(data)).not.toContain('sourceReference');
    await page.goto('/news?limit=2');
    await expect(page.getByText('Featured story', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Official notices' })).toBeVisible();
    await page.getByLabel('Search news').fill('physics');
    await page.getByLabel('News type', { exact: true }).selectOption('academic');
    await page.getByLabel('Category', { exact: true }).selectOption('synthetic-science');

    await expect(page).toHaveURL(/category=synthetic-science/);
    await expect(page.getByRole('navigation', { name: 'Pagination' })).toContainText('Page 1 of 3');
    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL(/page=2/);
    await page.reload();
    await expect(page.getByLabel('Search news')).toHaveValue('physics');
    await expect(page.getByLabel('News type', { exact: true })).toHaveValue('academic');
    await page.goBack();
    await expect(page).not.toHaveURL(/page=2/);
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ['/news', `/news/${sampleSlug}`]) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        await page.screenshot({
          path: `${output}/${path === '/news' ? 'news-fixture' : 'article-fixture'}-${width}.png`,
          fullPage: true,
          caret: 'initial',
        });
      }
    }
    await axeCheck(page);
    await page.goto('/news');
    await axeCheck(page);
    await page.getByLabel('Search news').press('Tab');
    await expect(page.getByLabel('News type', { exact: true })).toBeFocused();
    expect((await request.get('/api/news?category=../studio')).status()).toBe(422);
    expect((await request.get('/api/news?limit=9999')).status()).toBe(422);
    expect((await request.get('/api/news?q%5B%24ne%5D=x')).status()).toBe(422);
    const crossOrigin = await request.post('/api/editor/news', {
      headers: { Origin: 'https://external.test' },
      data: { title: 'Bad', slug: 'bad' },
    });
    expect(crossOrigin.status()).toBe(403);
    await request.post('/api/auth/logout', { headers: origin });
    await login(request, editorEmail);
    const draft = await create(request, 'editor-private-test');
    const forbidden = await request.patch(`/api/editor/news/${draft.id}`, {
      headers: origin,
      data: { ...payload(draft), action: 'publish', confirmAccuracy: true },
    });
    expect(forbidden.status()).toBe(403);
  });
  test('approved About sections and leadership render with safe copy and no private contacts', async ({
    page,
  }) => {
    await db.collection('sitesettings').insertOne({
      key: 'aboutContent',
      value: {
        introduction: 'Synthetic About introduction for layout validation.',
        story: 'Synthetic approved story for test purposes only.',
        mission: 'Synthetic mission fixture.',
        vision: 'Synthetic vision fixture.',
        values: [{ title: 'Synthetic value', description: 'Synthetic value description.' }],
        environment: 'Synthetic environment fixture.',
        facilities: [
          { title: 'Synthetic facility', description: 'Synthetic facility description.' },
        ],
        commitment: 'Synthetic student commitment fixture.',
        sourceReferences: ['Internal synthetic test approval'],
      },
      needsVerification: false,
      approvedAt: new Date(),
      approvedBy: adminId,
    });
    await db.collection('facultyprofiles').insertOne({
      title: 'Synthetic director',
      slug: 'synthetic-director',
      position: 'Synthetic director role',
      department: 'Synthetic leadership',
      currentAppointmentVerified: true,
      verifiedUntil: new Date(Date.now() + 86400000),
      qualifications: ['Synthetic credential'],
      appointmentYear: 2025,
      leadershipGroup: 'board',
      sourceReference: 'Internal synthetic profile approval',
      consentApproved: true,
      state: 'published',
      needsVerification: false,
      developmentOnly: false,
      approvedAt: new Date(),
      approvedBy: adminId,
      publishedAt: new Date(Date.now() - 60000),
    });
    await page.goto('/about');
    await expect(
      page.getByRole('heading', { name: 'Synthetic director', exact: true }),
    ).toBeVisible();
    await expect(page.locator('main')).toContainText('Synthetic credential');
    await expect(page.locator('main')).not.toContainText('Internal synthetic');
    await expect(page.locator('main')).not.toContainText('@example.test');
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({
        path: `${output}/about-fixture-${width}.png`,
        fullPage: true,
        caret: 'initial',
      });
    }
    await axeCheck(page);
  });
});
