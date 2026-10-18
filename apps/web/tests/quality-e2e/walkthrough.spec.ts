import { test, expect } from '@playwright/test';
import mongoose from 'mongoose';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { hashPassword } from '../../src/lib/auth/crypto';
import { localImageFixture } from '../fixtures/media';
const origin = process.env.SCOTT_QUALITY_ORIGIN ?? 'http://localhost:4100';
const output = resolve(process.env.SCOTT_QUALITY_EVIDENCE_DIR ?? '../../docs/evidence/phase-25');
test('final studio walkthrough has consistent responsive desks and live authorization', async ({
  page,
}, info) => {
  await mkdir(output, { recursive: true });
  const db = await mongoose.createConnection(process.env.SCOTT_QUALITY_URI!).asPromise(),
    id = new mongoose.Types.ObjectId(),
    email = `release-${info.project.name}@example.test`,
    password = 'Synthetic-release-review-password';
  await db.collection('editorialusers').insertOne({
    _id: id,
    email,
    displayName: 'Synthetic release reviewer',
    passwordHash: await hashPassword(password),
    role: 'WebsiteAdmin',
    enabled: true,
    inquiryAccess: true,
    recruitmentAccess: true,
    supportAccess: true,
  });
  try {
    const auth = await page.request.post('/api/auth/login', {
      headers: { Origin: origin },
      data: { email, password },
    });
    expect(auth.status()).toBe(200);
    const paths = [
      '/studio',
      '/studio/news',
      '/studio/news/new',
      '/studio/programs',
      '/studio/programs/new',
      '/studio/gallery',
      '/studio/gallery/new',
      '/studio/directory/faculty',
      '/studio/directory/vacancies',
      '/studio/admissions',
      '/studio/recruitment',
      '/studio/support',
      '/studio/inquiries',
      '/studio/faqs',
      '/studio/notices',
      '/studio/legal/privacy',
      '/studio/legal/terms',
      '/studio/settings',
      '/studio/account',
      '/studio/activity',
    ];
    for (const path of paths) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      await expect(page.locator('main h1'), path).toHaveCount(1);
      await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toHaveCount(0);
      if (path === '/studio/settings')
        await page.getByRole('button', { name: 'Load settings', exact: true }).click();
      if (path === '/studio/activity')
        await page.getByRole('button', { name: 'Load activity', exact: true }).click();
      for (const width of [360, 768, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          `${path} ${width}`,
        ).toBe(true);
        await page.screenshot({
          path: `${output}/${info.project.name}-desk-${path.replaceAll('/', '_')}-${width}.png`,
          fullPage: true,
        });
      }
    }
    await db.collection('editorialusers').updateOne({ _id: id }, { $set: { enabled: false } });
    expect((await page.request.get('/api/editor/news')).status()).toBe(401);
    await page.goto('/studio');
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
    await writeFile(
      `${output}/${info.project.name}-desks.json`,
      JSON.stringify(
        { paths, screenWidths: [360, 768, 1440], disabledAccountDenied: true },
        null,
        2,
      ),
    );
  } finally {
    await db.collection('editorialusers').updateOne(
      { _id: id },
      {
        $set: {
          enabled: false,
          inquiryAccess: false,
          recruitmentAccess: false,
          supportAccess: false,
        },
      },
    );
    await db
      .collection('editorialsessions')
      .updateMany({ userId: id }, { $set: { expiresAt: new Date() } });
    await db.close();
  }
});
test('final gallery detail, keyboard lightbox, external targets and not-found share the site language', async ({
  page,
}, info) => {
  await mkdir(output, { recursive: true });
  const db = await mongoose.createConnection(process.env.SCOTT_QUALITY_URI!).asPromise(),
    actor = new mongoose.Types.ObjectId(),
    slug = `synthetic-release-album-${info.project.name}`;
  const approval = {
    state: 'published',
    needsVerification: false,
    developmentOnly: false,
    approvedAt: new Date(),
    approvedBy: actor,
    publishedAt: new Date(Date.now() - 60000),
    sourceReference: 'Synthetic isolated release fixture',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  try {
    const fixture = await localImageFixture(
        info.project.name === 'chromium' ? 81 : info.project.name === 'firefox' ? 82 : 83,
      ),
      asset = await db.collection('assetrecords').insertOne({
        ...fixture,
        rightsStatus: 'approved',
        approvedBy: actor,
        consentRequired: false,
      }),
      album = await db.collection('galleryalbums').insertOne({
        ...approval,
        title: `Synthetic release album ${info.project.name}`,
        slug,
        description: 'Synthetic geometry for local review; no college photo or rights approval.',
        category: 'academics',
      });
    await db.collection('galleryitems').insertOne({
      ...approval,
      title: 'Synthetic geometric tile',
      slug: `${slug}-tile`,
      albumId: album.insertedId,
      assetId: asset.insertedId,
      alt: 'Synthetic geometric paths for local release review',
      caption: 'Code-generated synthetic geometry, not college photography.',
      sortOrder: 0,
    });
    await page.goto(`/gallery/${slug}`);
    await expect(page.locator('main h1')).toHaveCount(1);
    const image = page.getByAltText('Synthetic geometric paths for local release review');
    await expect(image).toBeVisible();
    await expect
      .poll(() => image.evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({
        path: `${output}/${info.project.name}-gallery-detail-${width}.png`,
        fullPage: true,
      });
    }
    const opener = page.locator('.gallery-grid button').first();
    await opener.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
    await db.collection('sitesettings').updateOne(
      { key: 'publicContact' },
      {
        $set: {
          value: {
            address: 'Synthetic local review address',
            email: 'release-contact@example.test',
            phone: '+923001234567',
            coordinates: { latitude: 31.4, longitude: 73.1 },
            officeHours: [],
            socials: [],
          },
          needsVerification: false,
          approvedAt: new Date(),
          approvedBy: actor,
        },
      },
      { upsert: true },
    );
    await page.goto('/contact');
    await expect(
      page.locator('a[href="mailto:release-contact@example.test"]').first(),
    ).toBeVisible();
    await expect(page.locator('a[href="tel:+923001234567"]').first()).toBeVisible();
    const map = page.locator('a[href^="https://www.google.com/maps/dir/"]');
    await expect(map).toHaveAttribute('target', '_blank');
    expect(new URL((await map.getAttribute('href'))!).searchParams.get('destination')).toBe(
      '31.4,73.1',
    );
    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const response = await page.goto('/final-missing-page');
      expect(response?.status()).toBe(404);
      await expect(page.locator('main h1')).toHaveText('A different path awaits.');
      await page.screenshot({
        path: `${output}/${info.project.name}-not-found-${width}.png`,
        fullPage: true,
      });
    }
  } finally {
    await db
      .collection('sitesettings')
      .updateOne(
        { key: 'publicContact' },
        { $set: { needsVerification: true, approvedAt: null, approvedBy: null } },
      );
    await db.close();
  }
});
