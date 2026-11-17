import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import mongoose from 'mongoose';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { hashPassword } from '../../src/lib/auth/crypto';
import { newsDraftSchema, karachiInput } from '../../src/lib/content/news';
import { galleryAlbumDraftSchema, galleryItemDraftSchema } from '../../src/lib/content/gallery';
import type { EditorNews } from '../../src/services/news-editor';
import type { EditorAlbum, EditorPhoto } from '../../src/services/gallery-editor';
import { localImageFixture } from '../fixtures/media';
const require = createRequire(import.meta.url),
  output = resolve(process.env.SCOTT_MEDIA_EVIDENCE_DIR ?? '../../docs/evidence/phase-07-08');
const headers = { Origin: 'http://localhost:3200' },
  password = 'Synthetic-media-browser-fixture-only',
  email = 'media-admin@example.test';
const source = 'Synthetic fixture approval in isolated test DB only',
  past = new Date(Date.now() - 60000).toISOString();
let db: mongoose.Connection, adminId: mongoose.Types.ObjectId;
const assets: { id: string; filename: string; alt: string }[] = [];
let draftId = '',
  draftSlug = '',
  articleSlug = '';
async function login(request: APIRequestContext) {
  expect(
    (await request.post('/api/auth/login', { headers, data: { email, password } })).status(),
  ).toBe(200);
}
async function data<T>(
  response: Awaited<ReturnType<APIRequestContext['post']>>,
  status = 200,
): Promise<T> {
  const body = (await response.json()) as { data: T };
  expect(response.status(), JSON.stringify(body)).toBe(status);
  return body.data;
}
function articlePayload(record: EditorNews) {
  const { id, version, state, needsVerification, scheduled, ...fields } = record;
  void id;
  void state;
  void needsVerification;
  void scheduled;
  return { ...fields, version };
}
async function news(request: APIRequestContext, slug: string, extra = {}) {
  return data<EditorNews>(
    await request.post('/api/editor/news', {
      headers,
      data: newsDraftSchema.parse({
        title: `Synthetic article: ${slug}`,
        slug,
        excerpt: 'Synthetic article layout and security test, not an official college story.',
        body: 'Synthetic article fixture.\n\nThis content exists in an isolated test database.',
        developmentOnly: false,
        publishedAt: past,
        sourceReference: source,
        ...extra,
      }),
    }),
    201,
  );
}
async function publishNews(request: APIRequestContext, record: EditorNews) {
  return data<EditorNews>(
    await request.patch(`/api/editor/news/${record.id}`, {
      headers,
      data: { ...articlePayload(record), action: 'publish', confirmAccuracy: true },
    }),
  );
}
async function album(request: APIRequestContext, slug: string, category = 'events') {
  return data<EditorAlbum>(
    await request.post('/api/editor/gallery/albums', {
      headers,
      data: galleryAlbumDraftSchema.parse({
        title: `Synthetic album: ${slug}`,
        slug,
        category,
        description: 'Synthetic test gallery; no college or student photographs.',
        sourceReference: source,
        developmentOnly: false,
        publishedAt: past,
      }),
    }),
    201,
  );
}
async function addPhoto(request: APIRequestContext, record: EditorAlbum, index: number) {
  const created = await data<EditorPhoto>(
    await request.post(`/api/editor/gallery/albums/${record.id}/photos`, {
      headers,
      data: galleryItemDraftSchema.parse({
        title: `Synthetic geometry ${index}`,
        assetId: assets[index].id,
        alt: assets[index].alt,
        caption: 'Code-generated geometry, not a campus photograph.',
        sourceReference: source,
        developmentOnly: false,
        sortOrder: index,
      }),
    }),
    201,
  );
  const { id, version, state, albumId, ...fields } = created;
  void state;
  void albumId;
  return data<EditorPhoto>(
    await request.patch(`/api/editor/gallery/photos/${id}`, {
      headers,
      data: { ...fields, version, action: 'publish', confirmAccuracy: true },
    }),
  );
}
async function approveAlbum(request: APIRequestContext, record: EditorAlbum) {
  const { id, version, state, ...fields } = record;
  void state;
  return data<EditorAlbum>(
    await request.patch(`/api/editor/gallery/albums/${id}`, {
      headers,
      data: { ...fields, version, action: 'publish', confirmAccuracy: true },
    }),
  );
}
async function axe(page: Page) {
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
  const violations = await page.evaluate(
    async () =>
      (
        await window.axe.run(document.querySelector('main')!, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
        })
      ).violations,
  );
  expect(violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) }))).toEqual([]);
}
async function shot(page: Page, name: string) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await page.screenshot({ path: `${output}/${name}.png`, fullPage: true, caret: 'initial' });
}
test.describe.serial('Article and Gallery acceptance in an isolated database', () => {
  test.beforeAll(async () => {
    await mkdir(output, { recursive: true });
    expect(process.env.SCOTT_MEDIA_TEST_URI).toMatch(/\/scott_media_e2e_/);
    db = await mongoose.createConnection(process.env.SCOTT_MEDIA_TEST_URI!).asPromise();
    adminId = new mongoose.Types.ObjectId();
    await db.collection('editorialusers').insertOne({
      _id: adminId,
      email,
      displayName: 'Synthetic media test admin',
      role: 'Admin',
      passwordHash: await hashPassword(password),
      enabled: true,
    });
    for (let i = 0; i < 16; i++) {
      const fixture = await localImageFixture(
        20 + i,
        i % 3 === 0 ? 640 : 960,
        i % 3 === 0 ? 900 : 640,
      );
      const result = await db.collection('assetrecords').insertOne({
        ...fixture,
        rightsStatus: 'approved',
        approvedBy: adminId,
        consentRequired: true,
        consentApproved: true,
      });
      assets.push({
        id: result.insertedId.toString(),
        filename: fixture.filename,
        alt: fixture.alt,
      });
    }
  });
  test.afterAll(async () => {
    await db.collection('editorialusers').updateOne({ email }, { $set: { enabled: false } });
    await db.close();
  });
  test('Gallery has honest responsive empty states and private media are not statically exposed', async ({
    page,
    request,
  }) => {
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/gallery');
      await expect(page.getByText('The gallery is being prepared.', { exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await shot(page, `gallery-empty-${width}`);
    }
    await axe(page);
    expect((await request.get(`/media/${assets[0].filename}`)).status()).toBe(404);
    expect((await request.get('/api/editor/gallery/albums')).status()).toBe(401);
    expect((await request.get('/api/gallery?album=../studio')).status()).toBe(422);
    const record = await db.collection('assetrecords').insertOne({
      ...(await localImageFixture(77)),
      rightsStatus: 'pending',
      approvedBy: adminId,
      consentRequired: true,
      consentApproved: false,
    });
    expect((await request.get(`/api/media/${record.insertedId}`)).status()).toBe(404);
    const range = await request.get(`/api/media/${assets[0].id}`, {
      headers: { Range: 'bytes=0-15' },
    });
    expect(range.status()).toBe(206);
    expect((await range.body()).length).toBe(16);
  });
  test('articles enforce real 404s, private previews, safe rich content and dynamic social metadata', async ({
    page,
    request,
  }) => {
    await login(request);
    const draft = await news(request, 'private-draft', { assetId: assets[0].id });
    draftId = draft.id;
    draftSlug = draft.slug;
    expect((await request.get(`/news/${draftSlug}`)).status()).toBe(404);
    expect((await request.get(`/api/news/${draftSlug}/social-image`)).status()).toBe(404);
    await page.goto(`/studio/news/${draftId}/preview`);
    await expect(
      page.getByRole('heading', { name: 'Editorial studio', exact: true }),
    ).toBeVisible();
    await login(page.request);
    await page.goto(`/studio/news/${draftId}/preview`);
    await expect(page.getByText('Private editorial preview.', { exact: false })).toBeVisible();
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
    await shot(page, 'article-private-preview');
    const rich = await news(request, 'rich-content', {
      assetId: assets[0].id,
      imageCaption: 'Synthetic lead illustration.',
      authorLabel: 'Synthetic author',
      richBody: [
        { type: 'heading', level: 2, text: 'Synthetic section heading' },
        { type: 'paragraph', text: '<script>window.unsafeArticle=true</script>' },
        { type: 'list', items: ['Synthetic first item', 'Synthetic second item'], ordered: true },
        { type: 'link', href: '/contact', label: 'Ask a college question' },
        { type: 'image', assetId: assets[1].id, caption: 'Synthetic embedded geometry.' },
      ],
    });
    await publishNews(request, rich);
    articleSlug = rich.slug;
    await publishNews(request, await news(request, 'related-story'));
    await page.goto(`/news/${articleSlug}`);
    await expect(page.getByRole('heading', { name: 'Synthetic section heading' })).toBeVisible();
    await expect(page.locator('.article-body script')).toHaveCount(0);
    expect(await page.evaluate(() => Object.hasOwn(window, 'unsafeArticle'))).toBe(false);
    await expect(page.getByRole('heading', { name: 'Related stories.' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('rich-content');
    expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toBe(
      `http://localhost:3200/news/${articleSlug}`,
    );
    const og = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(og).toContain(`/api/news/${articleSlug}/social-image`);
    const image = await request.get(og!);
    expect(image.status()).toBe(200);
    expect(image.headers()['content-type']).toContain('image/png');
    const schemas = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(schemas.some((v) => JSON.parse(v)['@type'] === 'BreadcrumbList')).toBe(true);
    expect(schemas.some((v) => JSON.parse(v).author?.name === 'Synthetic author')).toBe(true);
    await expect(page.locator('.article-body ol')).toHaveCSS('list-style-type', 'decimal');
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await shot(page, `article-rich-${width}`);
    }
    await axe(page);
    const future = await publishNews(
      request,
      await news(request, 'future-release', {
        publishedAt: new Date(Date.now() + 86400000).toISOString(),
      }),
    );
    expect((await request.get(`/news/${future.slug}`)).status()).toBe(404);
    const expired = await publishNews(
      request,
      await news(request, 'expired-story', {
        publishedAt: new Date(Date.now() - 86400000).toISOString(),
        expiresAt: past,
      }),
    );
    expect((await request.get(`/news/${expired.slug}`)).status()).toBe(404);
    expect((await request.get('/news/INVALID_slug')).status()).toBe(404);
  });
  test('sharing uses native share when available, clipboard fallback and a manual URL if blocked', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', {
        value: async (data: ShareData) => {
          document.documentElement.setAttribute('data-shared-url', data.url ?? '');
        },
        configurable: true,
      });
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (value: string) => {
            document.documentElement.setAttribute('data-copied-url', value);
          },
        },
        configurable: true,
      });
    });
    await page.goto(`/news/${articleSlug}`);
    const sharing = page.locator('.article-share');
    await sharing.getByRole('button', { name: 'Share', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute(
      'data-shared-url',
      `http://localhost:3200/news/${articleSlug}`,
    );
    await sharing.getByRole('button', { name: 'Copy link' }).click();
    await expect(sharing.getByRole('status')).toContainText('copied');
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async () => {
            throw new Error('Synthetic clipboard refusal');
          },
        },
        configurable: true,
      });
    });
    await sharing.getByRole('button', { name: 'Share', exact: true }).click();
    await expect(sharing.getByLabel('Article URL')).toHaveValue(
      `http://localhost:3200/news/${articleSlug}`,
    );
    await shot(page, 'article-manual-share');
  });
  test('Gallery filters, pagination, images and keyboard/swipe lightbox work with approved fixture albums', async ({
    page,
    request,
  }) => {
    await login(request);
    const first = await album(request, 'geometry-events');
    for (let i = 0; i < 13; i++) await addPhoto(request, first, i);
    await approveAlbum(request, first);
    const second = await album(request, 'geometry-academics', 'academics');
    for (let i = 13; i < 15; i++) await addPhoto(request, second, i);
    await approveAlbum(request, second);
    await page.goto('/gallery?limit=6');
    await expect(page.getByRole('navigation', { name: 'Pagination' })).toContainText('Page 1 of 3');
    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL(/page=2/);
    await page.reload();
    await expect(page.getByRole('navigation', { name: 'Pagination' })).toContainText('Page 2 of 3');
    await page.goBack();
    await expect(page).not.toHaveURL(/page=2/);
    await page
      .getByRole('navigation', { name: 'Gallery categories' })
      .getByRole('link', { name: 'Academic activities' })
      .click();
    await expect(page).toHaveURL(/category=academics/);
    await expect(page.locator('.gallery-grid > li')).toHaveCount(2);
    await page.getByLabel('Choose an album').selectOption('geometry-academics');

    await expect(page).toHaveURL(/album=geometry-academics/);
    await page.goto('/gallery?limit=6');
    for (const image of await page.locator('.gallery-grid img').all()) {
      await image.scrollIntoViewIfNeeded();
      await expect
        .poll(() =>
          image.evaluate(
            (el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0,
          ),
        )
        .toBe(true);
    }
    await expect(
      page.getByRole('button', { name: /^Open photograph \d+ of 6 on this page: / }),
    ).toHaveCount(6);
    const trigger = page.getByRole('button', { name: /^Open photograph 1 of 6 on this page: / });
    await trigger.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('.lightbox-controls')).toContainText('1 of 6');
    await page.keyboard.press('ArrowRight');
    await expect(dialog.locator('.lightbox-controls')).toContainText('2 of 6');
    await page.keyboard.press('ArrowLeft');
    await expect(dialog.locator('.lightbox-controls')).toContainText('1 of 6');
    await dialog
      .locator('.lightbox-stage')
      .dispatchEvent('pointerdown', { pointerType: 'touch', clientX: 300, clientY: 100 });
    await dialog
      .locator('.lightbox-stage')
      .dispatchEvent('pointerup', { pointerType: 'touch', clientX: 100, clientY: 100 });
    await expect(dialog.locator('.lightbox-controls')).toContainText('2 of 6');
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    await page.screenshot({
      path: `${output}/gallery-lightbox-desktop.png`,
      fullPage: false,
      caret: 'initial',
    });
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/gallery?limit=6');
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await shot(page, `gallery-fixture-${width}`);
    }
    await axe(page);
    await page.goto('/gallery/geometry-events?limit=6');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('geometry-events');
    await expect(page.getByRole('navigation', { name: 'Pagination' })).toContainText('Page 1 of 3');
  });
  test('the real Gallery editor publishes and archives an album, and broken images offer a working retry', async ({
    page,
    request,
  }) => {
    await login(page.request);
    await page.goto('/studio');
    await page.getByRole('link', { name: 'Open gallery desk' }).click();
    await page.getByRole('link', { name: 'Create album' }).click();
    await page.getByLabel('Album title').fill('Synthetic studio album');
    await page.getByLabel('Album URL slug').fill('studio-album');
    await page.getByLabel('Source / approval reference').fill(source);
    await page.getByLabel('Development/test album', { exact: true }).uncheck();
    await page.getByLabel('Album publication date & time').fill(karachiInput(past));
    await page.getByRole('button', { name: 'Save album draft' }).click();
    await expect(page).toHaveURL(/\/studio\/gallery\/[a-f0-9]{24}$/, { timeout: 30000 });
    await page.getByRole('button', { name: 'Add photograph', exact: true }).click();
    const add = page.getByRole('region', { name: 'Add a photograph' });
    await add.getByRole('button', { name: 'Choose an approved image from library' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: `Choose image: ${assets[15].alt}` })
      .click();
    await add.getByLabel('Photograph title', { exact: true }).fill('Synthetic studio photograph');
    await add.getByLabel('Meaningful image alt text').fill(assets[15].alt);
    await add
      .getByLabel('Verified photograph caption')
      .fill('Synthetic studio geometry; not a student photo.');
    await add.getByLabel('Photograph approval reference').fill(source);
    await add.getByLabel('Development/test photograph (cannot be published)').uncheck();
    await add.getByRole('button', { name: 'Save photograph draft' }).click();
    await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    const edit = page.getByRole('region', { name: 'Edit photograph: Synthetic studio photograph' });
    await edit.getByLabel('I have verified this photograph’s caption', { exact: false }).check();
    await edit.getByRole('button', { name: 'Approve photograph', exact: true }).click();
    await expect(edit.getByRole('status')).toContainText('approved');
    await page.getByLabel('I have confirmed this album’s title', { exact: false }).check();
    await page.getByRole('button', { name: 'Approve album publication' }).click();
    await expect(page.locator('.editor-workspace').getByRole('status')).toContainText(
      'publication approved',
    );
    await shot(page, 'gallery-studio-published');
    await axe(page);
    const [publicAlbum] = await Promise.all([
      page.waitForEvent('popup'),
      page.getByRole('link', { name: 'View public album' }).click(),
    ]);
    await publicAlbum.waitForLoadState();
    await expect(publicAlbum.getByRole('heading', { level: 1 })).toHaveText(
      'Synthetic studio album',
    );
    await publicAlbum.route('**/api/media/*/optimized?*', (route) => {
      const value = new URL(route.request().url()).pathname;
      return value === `/api/media/${assets[15].id}/optimized`
        ? route.fulfill({ status: 404, body: '' })
        : route.continue();
    });
    await publicAlbum.reload();
    await expect(publicAlbum.getByRole('button', { name: 'Retry image' })).toBeVisible();
    await publicAlbum.unroute('**/api/media/*/optimized?*');
    await publicAlbum.getByRole('button', { name: 'Retry image' }).click();
    await expect
      .poll(() =>
        publicAlbum
          .locator('.gallery-grid img')
          .evaluate((el) => (el as HTMLImageElement).naturalWidth > 0),
      )
      .toBe(true);
    await login(request);
    const records = await data<{ items: EditorAlbum[] }>(
      await request.get('/api/editor/gallery/albums'),
    );
    const current = records.items.find((v) => v.slug === 'studio-album')!;
    await page.goto(`/studio/gallery/${current.id}`);
    await page.getByRole('button', { name: 'Archive album', exact: true }).click();
    await expect(page.locator('.editor-workspace').getByRole('status')).toContainText(
      'Album archived',
    );
    expect((await request.get('/gallery/studio-album')).status()).toBe(404);
    await page.setViewportSize({ width: 390, height: 900 });
    await shot(page, 'gallery-studio-archived-mobile');
  });
});
