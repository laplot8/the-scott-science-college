import { test, expect } from '@playwright/test';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import {
  facultyDisplayText,
  facultyPortraitPosition,
} from '../../src/lib/content/faculty-presentation';
const require = createRequire(import.meta.url);
const output = resolve(
  process.env.SCOTT_CARD_REVIEW === '1'
    ? '../../docs/evidence/card-consistency'
    : '../../docs/evidence/faculty-review',
);
type Person = {
  title: string;
  slug: string;
  position: string;
  qualifications: string[];
  image: string | null;
  leadershipGroup: string | null;
};
const catalogue = JSON.parse(
  await readFile(resolve('../../content/migration/catalogue.json'), 'utf8'),
) as { people: Person[] };
const media = JSON.parse(
  await readFile(resolve('../../docs/evidence/source-migration/library-audit.json'), 'utf8'),
) as { approvedAssets: { id: string; sourceUrl: string }[] };

test('all 29 source profiles retain their correct portraits and details across every results page and width', async ({
  page,
  request,
}, testInfo) => {
  await mkdir(output, { recursive: true });
  const seen = new Set<string>();
  const failures: string[] = [];
  page.on('response', (r) => {
    if (r.url().startsWith('http://localhost:3000') && r.status() >= 400)
      failures.push(`${r.status()} ${r.url()}`);
  });
  for (let number = 1; number <= 4; number++) {
    const response = await request.get(`/api/faculty?page=${number}&limit=9`);
    expect(response.status()).toBe(200);
    const { data } = await response.json();
    expect(data.total).toBe(29);
    expect(data.pages).toBe(4);
    await page.goto(`/faculty?page=${number}`, { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('.leadership-profile')).toHaveCount(data.items.length);
    for (const item of data.items) {
      expect(seen.has(item.slug)).toBe(false);
      seen.add(item.slug);
      const source = catalogue.people.find((p) => p.slug === item.slug)!;
      expect(item.title).toBe(facultyDisplayText(source.title));
      expect(item.position).toBe(facultyDisplayText(source.position));
      expect(item.qualifications).toEqual(source.qualifications.map(facultyDisplayText));
      const card = page.locator(`#${item.slug}`);
      await expect(card.locator('h3')).toHaveText(item.title);
      if (source.image) {
        const sourceAsset = media.approvedAssets.find((a) => a.sourceUrl === source.image)!;
        expect(item.image.src).toContain(sourceAsset.id);
        const image = card.locator('img');
        await image.scrollIntoViewIfNeeded();
        await expect(image).toHaveAttribute('alt', item.title);
        await expect(image).toHaveCSS('object-position', facultyPortraitPosition(item.title));
        await expect(image).toHaveJSProperty('complete', true);
        await expect(image).not.toHaveJSProperty('naturalWidth', 0);
      } else {
        expect(item.image).toBeUndefined();
        await expect(card.locator('.image-wrapper')).toHaveCount(0);
        await expect(
          card.getByRole('img', { name: `Default profile image: ${item.title}` }),
        ).toBeVisible();
        await expect(card.locator('img')).toHaveAttribute(
          'src',
          '/images/profile-placeholder.webp',
        );
      }
    }
    if (number === 1)
      expect(data.items.slice(0, 6).map((p: { group: string }) => p.group)).toEqual([
        'board',
        'board',
        'board',
        'administration',
        'coordination',
        'coordination',
      ]);
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const a11y = await page.evaluate(() =>
      window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
      }),
    );
    expect(a11y.violations).toEqual([]);
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 950 });
      for (const image of await page.locator('.leadership-profile img').all()) {
        await image.scrollIntoViewIfNeeded();
        await expect(image).toHaveJSProperty('complete', true);
        await expect(image).not.toHaveJSProperty('naturalWidth', 0);
        if (await image.getAttribute('alt')) {
          const style = await image.evaluate((element) => ({
            fit: getComputedStyle(element).objectFit,
            width: element.getBoundingClientRect().width,
            frameWidth: element.closest('.card-media')!.getBoundingClientRect().width,
          }));
          expect(style.fit).toBe('cover');
          expect(style.width).toBeCloseTo(style.frameWidth, 0);
        }
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      ).toBe(true);
      const geometry = await page.locator('.leadership-profile').evaluateAll((cards) =>
        cards.map((card) => {
          const rect = card.getBoundingClientRect(),
            media = card.querySelector('.card-media')!.getBoundingClientRect();
          return {
            width: rect.width,
            height: rect.height,
            mediaHeight: media.height,
            radius: getComputedStyle(card).borderRadius,
            padding: getComputedStyle(card.querySelector('.card-content')!).padding,
            overflow: card.scrollHeight > card.clientHeight + 1,
          };
        }),
      );
      expect(new Set(geometry.map((card) => Math.round(card.width))).size).toBe(1);
      expect(new Set(geometry.map((card) => Math.round(card.height))).size).toBe(1);
      expect(new Set(geometry.map((card) => card.padding)).size).toBe(1);
      for (const card of geometry) {
        expect(card.mediaHeight).toBe(280);
        expect(card.radius).toBe('8px');
        expect(card.overflow).toBe(false);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: resolve(output, `${testInfo.project.name}-page-${number}-${width}.png`),
        fullPage: true,
      });
      if (process.env.SCOTT_CARD_REVIEW === '1' && number === 2 && width === 1440)
        await page
          .locator('.directory-group')
          .first()
          .screenshot({
            path: resolve(output, `${testInfo.project.name}-faculty-cards-desktop.png`),
          });
    }
  }
  expect(seen.size).toBe(29);
  expect(failures).toEqual([]);
});

test('search, team filtering, empty states and next/previous navigation work', async ({ page }) => {
  await page.goto('/faculty');
  await page.getByRole('searchbox', { name: 'Find a name or subject' }).fill('akasha bashir');

  await expect(page.locator('.leadership-profile')).toHaveCount(1);
  await expect(page.locator('.leadership-profile h3')).toHaveText('Akasha Bashir');
  await page.getByRole('link', { name: 'Clear filters', exact: true }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('');
  await page.getByLabel('Team or department').selectOption('Administration');

  await expect(page.locator('.leadership-profile')).toHaveCount(2);
  await expect(page.locator('.leadership-profile').filter({ hasText: 'Clerk' })).toHaveCount(1);
  await page.getByRole('searchbox').fill('no-such-person-xyz');

  await expect(page.getByRole('heading', { name: 'No matching profiles' })).toBeVisible();
  await page.goto('/faculty');
  await page.getByRole('link', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Pagination' })).toContainText('Page 2 of 4');
  await page.getByRole('link', { name: 'Previous', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Pagination' })).toContainText('Page 1 of 4');
  await page.getByRole('searchbox').fill('BS Math');

  await expect(page.locator('.leadership-profile')).toHaveCount(1);
  await expect(page.locator('.leadership-profile')).toContainText('Haifa Dar');
});

test('shared portraits still render on the homepage and About', async ({ page }) => {
  for (const route of ['/', '/about']) {
    await page.goto(route, { waitUntil: 'networkidle' });
    for (const image of await page.locator('.person-card img, .leadership-profile img').all()) {
      await image.scrollIntoViewIfNeeded();
      await expect(image).toHaveJSProperty('complete', true);
      await expect(image).not.toHaveJSProperty('naturalWidth', 0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );
  }
});
