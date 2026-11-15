import { expect, test } from '@playwright/test';

for (const width of [390, 768, 1024, 1440]) {
  test(`About caption and section links stay clear of the header at ${width}px`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route('**/*', (route) =>
      route.request().method() === 'GET' && new URL(route.request().url()).origin === baseURL
        ? route.continue()
        : route.abort(),
    );
    await page.goto('/about');
    const image = page.locator('.about-visual img');
    await expect(image).toBeVisible();
    await image.evaluate((element) => (element as HTMLImageElement).decode());
    const caption = page.locator('.about-hero-caption');
    await expect(caption).toContainText('Campus life at The Scott Science College.');
    expect(
      await caption.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const parent = element.closest('figure')!;
        const figure = parent.getBoundingClientRect();
        const img = parent.querySelector('.image-wrapper')!.getBoundingClientRect();
        const bounds = range.getBoundingClientRect();
        return (
          bounds.left >= figure.left &&
          bounds.right <= figure.right &&
          bounds.top > img.bottom &&
          bounds.bottom <= figure.bottom
        );
      }),
    ).toBe(true);

    const nav = page.getByRole('navigation', { name: 'On this page' });
    await expect(nav).toHaveCSS('position', 'static');
    for (const id of ['story', 'purpose', 'environment', 'leadership', 'next-step']) {
      await nav.locator(`a[href="#${id}"]`).click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      const heading = page.locator(`#${id} h2`).first();
      await expect(heading).toBeVisible();
      await expect
        .poll(() =>
          heading.evaluate((el) => {
            const header = document.querySelector('.site-header')!.getBoundingClientRect();
            const nav = document.querySelector('.about-index')!.getBoundingClientRect();
            return el.getBoundingClientRect().top >= Math.max(header.bottom, nav.bottom) - 1;
          }),
        )
        .toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}

test('the Home inquiry panel preserves its two public actions', async ({ page }) => {
  await page.goto('/');
  const inquiry = page.getByRole('region', { name: 'Questions are a good beginning.' });
  await expect(inquiry.getByRole('link', { name: 'Contact Scott' })).toHaveAttribute(
    'href',
    '/contact',
  );
  await expect(inquiry.getByRole('link', { name: 'More guidance' })).toHaveAttribute(
    'href',
    '/faq',
  );
});

for (const width of [390, 1440]) {
  test(`the hero leads to programs and its academic and gallery cards are full-surface links at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const actions = page.locator('.hero-copy .home-photo-actions');
    const primary = actions.getByRole('link', { name: 'Explore Programs' });
    await primary.focus();
    await expect(primary).toBeFocused();
    await expect
      .poll(() => primary.evaluate((el) => getComputedStyle(el).outlineStyle))
      .not.toBe('none');
    await expect(actions.getByRole('link', { name: 'Admissions' })).toHaveAttribute(
      'href',
      '/admissions',
    );
    await primary.press('Enter');
    await expect(page).toHaveURL(/\/academics$/);

    for (const [selector, destination] of [
      ['.home-programs .academic-card', /\/contact\?program=.+#inquiry$/],
      ['.home-gallery .gallery-card', /\/gallery\/[^/]+$/],
    ] as const) {
      await page.goto('/');
      const card = page.locator(selector).first();
      await expect(card.getByRole('link')).toHaveCount(1);
      await card.click({ position: { x: 8, y: 24 } });
      await expect(page).toHaveURL(destination);
    }
  });
}

test('About keeps community imagery outside leadership and opens the full exploration cards', async ({
  page,
}) => {
  await page.goto('/about');
  await expect(page.locator('#leadership img')).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Leadership profiles are awaiting confirmation.' }),
  ).toBeVisible();
  await expect(page.locator('.about-community .source-community img')).toHaveCSS(
    'object-fit',
    'contain',
  );
  await expect(page.locator('#environment img')).toHaveCSS('object-fit', 'contain');
  const faculty = page.locator('#next-step .explore-card').filter({ hasText: 'Meet the faculty' });
  await expect(faculty.getByRole('link')).toHaveCount(1);
  await faculty.click({ position: { x: 8, y: 24 } });
  await expect(page).toHaveURL(/\/faculty$/);
});

test('mobile navigation and footer retain working public links', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Open menu' });
  await trigger.click();
  const menu = page.getByRole('dialog', { name: 'Main navigation' });
  await expect(menu.getByRole('link', { name: 'Gallery' })).toHaveAttribute('href', '/gallery');
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  const footer = page.getByRole('contentinfo');
  await expect(footer.getByRole('link', { name: /Hantalyze/ })).toHaveAttribute(
    'href',
    'https://hantalyze.com',
  );
  await footer.getByRole('link', { name: 'Contact the college' }).click();
  await expect(page).toHaveURL(/\/contact$/);
});
