import { test, expect } from '@playwright/test';

test('typing, combined categories, reset and pagination preserve focus, shell and scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/academics');
  const search = page.getByRole('searchbox', { name: 'Search programs' });
  await expect(page.locator('.reactive-collection')).toHaveAttribute('data-enhanced', 'true');
  await page.evaluate(() => {
    window.scrollTo(0, 300);
    document.querySelector('header')!.setAttribute('data-preserved', 'yes');
  });
  const y = await page.evaluate(() => scrollY);
  const loads: string[] = [];
  page.on('request', (r) => {
    if (r.isNavigationRequest()) loads.push(r.url());
  });
  await search.fill('  PHYS  ');
  await expect(page).toHaveURL(/q=PHYS/);
  await expect(page.locator('.reactive-collection')).toHaveAttribute('aria-busy', 'false');
  await expect(search).toBeFocused();
  await expect(page.locator('.academic-card')).not.toHaveCount(0);
  expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(5);
  await page
    .getByRole('navigation', { name: 'Program categories' })
    .getByRole('link', { name: 'Intermediate', exact: true })
    .click();
  await expect(page).toHaveURL(/category=intermediate/);
  await expect(page).toHaveURL(/q=PHYS/);
  await search.fill('no-matching-program-xyz');
  await expect(page.getByText('No programs match your search.', { exact: false })).toBeVisible();
  await page.getByRole('link', { name: 'Clear filters', exact: true }).click();
  await expect(page).toHaveURL(/\/academics$/);
  await expect(search).toHaveValue('');
  await expect(page.locator('.academic-card')).toHaveCount(9);
  await expect(page.locator('.collection-status')).toHaveText('12 programs found');
  expect(loads).toEqual([]);
  await expect(page.locator('header.site-header')).toHaveAttribute('data-preserved', 'yes');
});

test('gallery album typing composes with categories and keeps the lightbox functional', async ({
  page,
}) => {
  await page.goto('/gallery');
  await expect(page.locator('.reactive-collection')).toHaveAttribute('data-enhanced', 'true');
  const search = page.getByRole('searchbox', { name: 'Search albums and photographs' });
  await search.fill('LEARN');
  await expect(page).toHaveURL(/q=LEARN/);
  await expect(page.locator('.album-matches a')).toContainText(['Learning at Scott']);
  await expect(page.locator('.gallery-grid > li')).not.toHaveCount(0);
  await expect(search).toBeFocused();
  await page
    .getByRole('button', { name: /^Open photograph:/ })
    .first()
    .click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await search.fill('zzzz-no-album');
  await expect(
    page.getByText('No photographs match these filters.', { exact: true }),
  ).toBeVisible();
  await search.fill('');
  await expect(page).not.toHaveURL(/q=/);
  await page.locator('#gallery-album').selectOption('scott-learning');
  await expect(page).toHaveURL(/album=scott-learning/);
  await expect(page.locator('.gallery-grid > li')).not.toHaveCount(0);
});

test('typing immediately after reset cannot restore a departed category', async ({ page }) => {
  await page.goto('/academics?category=intermediate');
  await expect(page.locator('.reactive-collection')).toHaveAttribute('data-enhanced', 'true');
  const search = page.getByRole('searchbox', { name: 'Search programs' });
  await search.fill('Physics');
  await expect(page).toHaveURL(/q=Physics/);
  await expect(page.locator('.reactive-collection')).toHaveAttribute('aria-busy', 'false');
  await page.getByRole('link', { name: 'Clear filters', exact: true }).click();
  await search.fill('Chemistry');
  await expect(page).toHaveURL(/q=Chemistry/);
  await expect(page).not.toHaveURL(/category=/);
  await expect(search).toHaveValue('Chemistry');
  await expect(page.locator('.academic-card')).not.toHaveCount(0);
});

test('superseded responses, pagination and browser history retain the newest query and position', async ({
  page,
}) => {
  await page.goto('/academics?limit=2');
  await expect(page.locator('.reactive-collection')).toHaveAttribute('data-enhanced', 'true');
  const search = page.getByRole('searchbox', { name: 'Search programs' });
  let finishDelayed: () => void = () => {};
  const delayedFinished = new Promise<void>((resolve) => {
    finishDelayed = resolve;
  });
  await page.route('**/academics?*', async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get('q') === 'old-query') {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      try {
        await route.continue();
      } finally {
        finishDelayed();
      }
    } else await route.continue();
  });
  await search.fill('old-query');
  await page.waitForRequest((r) => new URL(r.url()).searchParams.get('q') === 'old-query');
  await search.fill('physics');
  await expect(page).toHaveURL(/q=physics/);
  await expect(page.locator('.reactive-collection')).toHaveAttribute('aria-busy', 'false');
  // Finish the deliberately delayed handler before starting an unrelated hard navigation.
  // A late response must still leave the newer query and its input intact.
  await delayedFinished;
  await page.waitForLoadState('networkidle');
  await expect(page).toHaveURL(/q=physics/);
  await expect(search).toHaveValue('physics');
  await expect(page.locator('.academic-card')).not.toHaveCount(0);
  await page.getByRole('link', { name: 'Clear filters', exact: true }).click();
  await expect(page).toHaveURL(/\/academics$/);
  await expect(page.locator('.reactive-collection')).toHaveAttribute('aria-busy', 'false');
  await page.goto('/academics?limit=2');
  await expect(page.locator('.reactive-collection')).toHaveAttribute('data-enhanced', 'true');
  await page.locator('.pagination').scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => scrollY);
  await page.getByRole('link', { name: 'Next', exact: true }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.locator('.pagination')).toContainText('Page 2');
  expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(5);
  await page.goBack();
  await expect(page.locator('.pagination')).toContainText('Page 1');
  await page.goForward();
  await expect(page.locator('.pagination')).toContainText('Page 2');
});

test('native GET search and content still work without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${process.env.SCOTT_REDESIGN_ORIGIN ?? 'http://127.0.0.1:4500'}/academics`);
  await page.getByRole('searchbox', { name: 'Search programs' }).fill('physics');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page).toHaveURL(/q=physics/);
  await expect(page.locator('.academic-card')).not.toHaveCount(0);
  await context.close();
});

test('faculty, news and FAQ update automatically with accessible result announcements', async ({
  page,
}) => {
  for (const [route, label, text] of [
    ['/faculty', 'Find a name or subject', 'Azmat'],
    ['/news', 'Search news', 'zzzz-empty-news'],
    ['/faq', 'Search questions', 'program'],
  ]) {
    await page.goto(route);
    await expect(page.locator('.reactive-collection')).toHaveAttribute('data-enhanced', 'true');
    await page.getByRole('searchbox', { name: label }).fill(text);
    await expect(page).toHaveURL(new RegExp(`q=${text}`));
    await expect(page.locator('.reactive-collection')).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('.collection-status')).toContainText('found');
  }
  await page.locator('#faq-category').selectOption('academics');
  await expect(page).toHaveURL(/category=academics/);
});

test('carousel exposes contextual destinations, keyboard, swipe, bounded eager images and stable dimensions', async ({
  page,
}) => {
  await page.goto('/');
  const carousel = page.getByRole('region', { name: 'Explore Scott', exact: true });
  await expect(carousel.getByRole('button', { name: 'Next slide' })).toBeVisible();
  const initial = await carousel.boundingBox();
  await expect(carousel.locator('.campus-slide[data-active] a')).toHaveAttribute(
    'href',
    '/gallery',
  );
  await expect(carousel.locator('img')).toHaveCount(2);
  expect(await carousel.locator('img').first().getAttribute('fetchpriority')).toBe('high');
  await carousel.getByRole('button', { name: 'Next slide' }).click();
  await expect(carousel.locator('.campus-slide[data-active] a')).toHaveAttribute(
    'href',
    '/academics',
  );
  await carousel.getByRole('button', { name: 'Next slide' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(carousel.locator('.campus-slide[data-active] a')).toHaveAttribute(
    'href',
    '/admissions',
  );
  await carousel
    .locator('.campus-slides')
    .dispatchEvent('pointerdown', { pointerType: 'touch', clientX: 80, clientY: 100 });
  await carousel
    .locator('.campus-slides')
    .dispatchEvent('pointerup', { pointerType: 'touch', clientX: 180, clientY: 105 });
  await expect(carousel.locator('.campus-slide[data-active] a')).toHaveAttribute(
    'href',
    '/academics',
  );
  const final = await carousel.boundingBox();
  expect(Math.abs(final!.height - initial!.height)).toBeLessThan(2);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await carousel.getByRole('button', { name: 'Next slide' }).click();
  expect(await carousel.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
});

test('forward navigation, history, anchors, single indicators and clean footer retain expected positions', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/');
  await expect(page.locator('.site-header')).toHaveAttribute('data-enhanced', 'true');
  await page.evaluate(() => window.scrollTo(0, 1000));
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(1000);
  const galleryLink = page
    .getByRole('navigation', { name: 'Main', exact: true })
    .getByRole('link', { name: 'Gallery', exact: true });
  const target = await galleryLink.boundingBox();
  expect(target!.y).toBeGreaterThanOrEqual(0);
  // Locator.click's scroll-into-view changes the departure position of a sticky link in Edge.
  await page.mouse.click(target!.x + target!.width / 2, target!.y + target!.height / 2);
  await expect(page).toHaveURL(/\/gallery$/);
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(0);
  const active = page.locator('.desktop-nav > [aria-current="page"]');
  const styles = await active.evaluate((el) => ({
    shadow: getComputedStyle(el).boxShadow,
    decoration: getComputedStyle(el).textDecorationLine,
    border: getComputedStyle(el).borderBottomWidth,
    indicator: getComputedStyle(el, '::after').height,
  }));
  expect(styles).toEqual({ shadow: 'none', decoration: 'none', border: '0px', indicator: '2px' });
  await expect(page.locator('.nav-pending')).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBeGreaterThan(900);
  await page.getByRole('link', { name: 'Discover life at Scott' }).click();
  await expect(page).toHaveURL(/#discover-scott/);
  await expect
    .poll(() => page.locator('#discover-scott').evaluate((el) => el.getBoundingClientRect().top))
    .toBeGreaterThan(80);
  await page.locator('footer').scrollIntoViewIfNeeded();
  expect(
    await page.evaluate(() =>
      Math.round(
        document.documentElement.scrollHeight -
          (document.querySelector('footer')!.getBoundingClientRect().bottom + scrollY),
      ),
    ),
  ).toBeCloseTo(0, 0);
  await expect(page.getByRole('link', { name: 'Website feedback', exact: true })).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Report a website issue', exact: false }),
  ).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Back to top', exact: true }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('owner-supplied campus map is responsive and allowed by CSP', async ({ page }) => {
  const response = await page.goto('/contact');
  expect(response?.headers()['content-security-policy']).toContain(
    'frame-src https://www.google.com/maps/embed;',
  );
  const map = page.getByTitle('The Scott Science College on Google Maps');
  await expect(map).toHaveAttribute(
    'src',
    /https:\/\/www\.google\.com\/maps\/embed\?pb=.*0x2e38e4858d5e18d9/,
  );
  await expect(map).toHaveAttribute('loading', 'lazy');
  await expect(map).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await map.scrollIntoViewIfNeeded();
    await expect(map).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const box = await map.boundingBox();
    expect(box!.width).toBeLessThanOrEqual(width);
    expect(box!.height).toBeGreaterThan(100);
  }
  const maps = page.getByRole('link', { name: /Search address in Maps/ });
  const url = new URL((await maps.getAttribute('href'))!);
  expect(url.hostname).toBe('www.google.com');
  expect(url.searchParams.get('query')).toContain('Saib');
  expect(url.searchParams.get('query')).toContain('Wahndo');
  await expect(
    page.getByText('No map or third-party tracking loads', { exact: false }),
  ).toHaveCount(0);
});

test('admissions program selection updates its panel automatically and preserves the shell', async ({
  page,
}) => {
  await page.goto('/admissions');
  await expect(page.locator('.reactive-collection')).toHaveAttribute('data-enhanced', 'true');
  await page.locator('#admissions-program').selectOption('ics');
  await expect(page).toHaveURL(/program=ics/);
  await expect(page.locator('.admissions-selected h3')).toHaveText('ICS');
  await expect(page.getByRole('button', { name: 'Explore this program', exact: true })).toHaveCount(
    0,
  );
});

test('FAQ answer links reset search controls and open their approved answer', async ({ page }) => {
  await page.goto('/faq');
  await expect(page.locator('.reactive-collection')).toHaveAttribute('data-enhanced', 'true');
  const search = page.getByRole('searchbox', { name: 'Search questions' });
  await search.fill('program');
  await expect(page).toHaveURL(/q=program/);
  await expect(page.locator('.reactive-collection')).toHaveAttribute('aria-busy', 'false');
  const answer = page.locator('.faq-section details').first();
  await answer.locator('summary').click();
  await answer.getByRole('link', { name: 'Link to this answer', exact: true }).click();
  await expect(page).toHaveURL(/question=/);
  await expect(search).toHaveValue('');
  await expect(page.locator('.faq-section details[open]')).toHaveCount(1);
});
