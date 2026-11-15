import { test as base, expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const evidence = resolve(
  process.env.SCOTT_FOOTER_EVIDENCE ?? '../../docs/evidence/footer-presentation',
);
const test = base.extend<{ readOnlyRequests: void }>({
  readOnlyRequests: [
    async ({ context, baseURL }, use) => {
      const mutations: string[] = [];
      await context.route('**/*', (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (!['GET', 'HEAD'].includes(request.method())) mutations.push(request.method());
        return ['GET', 'HEAD'].includes(request.method()) &&
          url.origin === baseURL &&
          (!url.pathname.startsWith('/api/') || url.pathname.startsWith('/api/media/'))
          ? route.continue()
          : route.abort();
      });
      await mkdir(evidence, { recursive: true });
      await use();
      expect(mutations).toEqual([]);
    },
    { auto: true },
  ],
});
for (const width of [320, 360, 390, 768, 1024, 1440]) {
  test(`compact footer preserves content, framing and reachable controls at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width < 500 ? 844 : 1000 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const footer = page.locator('.site-footer');
    await footer.scrollIntoViewIfNeeded();
    await expect(footer.locator('.brand-logo')).toBeVisible();
    await page.waitForFunction(() => {
      const logo = document.querySelector<HTMLImageElement>('.site-footer .brand-logo');
      return !!logo?.complete && logo.naturalWidth > 0;
    });
    await footer.locator('.developer-credit').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const image = document.querySelector<HTMLImageElement>('.developer-credit-logo img');
      return !!image?.complete && image.naturalWidth > 0;
    });
    const metrics = await footer.evaluate((element) => {
      const grid = element.querySelector('.footer-grid')!;
      const logo = element.querySelector<HTMLImageElement>('.brand-logo')!;
      const rect = (el: Element) => {
        const box = el.getBoundingClientRect();
        return { x: box.x, y: box.y + scrollY, width: box.width, height: box.height };
      };
      return {
        width: innerWidth,
        height: element.getBoundingClientRect().height,
        columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
        overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
        groups: [...grid.children].map(rect),
        links: [...element.querySelectorAll('a')].map((link) => ({
          href: link.getAttribute('href'),
          ...rect(link),
        })),
        navMargins: [...grid.querySelectorAll('nav > a')].map(
          (link) => getComputedStyle(link).marginBottom,
        ),
        logo: {
          ...rect(logo),
          objectFit: getComputedStyle(logo).objectFit,
          decoded: logo.complete && logo.naturalWidth > 0,
          deliveredWidth: logo.naturalWidth,
          deliveredHeight: logo.naturalHeight,
        },
        headerLogo: rect(document.querySelector('.site-header .brand-logo')!),
        developer: {
          ...rect(element.querySelector('.developer-credit')!),
          symbol: rect(element.querySelector('.developer-credit-logo')!),
          name: rect(element.querySelector('.developer-credit a > span:nth-child(2)')!),
          gap: getComputedStyle(element.querySelector('.developer-credit a')!).gap,
          image: {
            decoded:
              !!element.querySelector<HTMLImageElement>('.developer-credit-logo img')?.complete &&
              element.querySelector<HTMLImageElement>('.developer-credit-logo img')!.naturalWidth >
                0,
            width: element.querySelector<HTMLImageElement>('.developer-credit-logo img')!
              .naturalWidth,
            height: element.querySelector<HTMLImageElement>('.developer-credit-logo img')!
              .naturalHeight,
          },
        },
      };
    });
    const originalHeights: Record<number, number> = {
      320: 861.890625,
      360: 837.390625,
      390: 837.390625,
      768: 697.34375,
      1024: 421.671875,
      1440: 421.671875,
    };
    expect(metrics.height).toBeLessThanOrEqual(originalHeights[width] + 1);
    expect(metrics.developer.height).toBe(44);
    expect(metrics.developer.symbol.height).toBe(width < 768 ? 22 : 24);
    expect(metrics.developer.symbol.width).toBe(metrics.developer.symbol.height);
    expect(metrics.developer.image.decoded).toBe(true);
    expect(metrics.developer.image.width).toBe(1254);
    expect(metrics.developer.image.height).toBe(1254);
    expect(metrics.developer.gap).toBe('7px');
    expect(
      Math.abs(
        metrics.developer.symbol.y +
          metrics.developer.symbol.height / 2 -
          metrics.developer.name.y -
          metrics.developer.name.height / 2,
      ),
    ).toBeLessThan(1);
    expect(
      metrics.developer.name.x - metrics.developer.symbol.x - metrics.developer.symbol.width,
    ).toBe(7);
    expect(metrics.overflow).toBe(0);
    expect(metrics.columns).toBe(width >= 1024 ? 4 : 2);
    expect(metrics.groups).toHaveLength(4);
    expect(metrics.height).toBeLessThan(width >= 1024 ? 480 : width >= 768 ? 750 : 900);
    expect(metrics.navMargins.every((margin) => margin === '0px')).toBe(true);
    for (const link of metrics.links) {
      expect(link.width).toBeGreaterThanOrEqual(44);
      expect(link.height).toBeGreaterThanOrEqual(44);
    }
    expect(metrics.logo.objectFit).toBe('contain');
    expect(metrics.logo.decoded).toBe(true);
    expect(metrics.logo.width / metrics.headerLogo.width).toBeGreaterThanOrEqual(1.15);
    expect(metrics.logo.width / metrics.headerLogo.width).toBeLessThanOrEqual(1.2);
    expect(metrics.logo.deliveredWidth).toBeGreaterThanOrEqual(metrics.logo.width);
    if (width >= 1024)
      expect(
        Math.max(...metrics.groups.map((group) => group.y)) - metrics.groups[0].y,
      ).toBeLessThan(1);
    await expect(footer.getByText('Explore. Ask questions.')).toBeVisible();
    await expect(
      footer.getByText(`© ${new Date().getFullYear()} The Scott Science College`),
    ).toBeVisible();
    const credit = footer.getByRole('link', { name: 'Hantalyze (opens in a new tab)' });
    await expect(credit).toHaveAttribute('href', 'https://hantalyze.com');
    await expect(credit).toHaveAttribute('target', '_blank');
    await expect(credit).toHaveAttribute('rel', 'noopener noreferrer');
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const back = page.getByRole('button', { name: 'Back to top', exact: true });
    await expect(back).toBeVisible();
    const backBox = (await back.boundingBox())!;
    for (const link of await footer.locator('a').all()) {
      const box = (await link.boundingBox())!;
      const overlapX =
        Math.min(box.x + box.width, backBox.x + backBox.width) - Math.max(box.x, backBox.x);
      const overlapY =
        Math.min(box.y + box.height, backBox.y + backBox.height) - Math.max(box.y, backBox.y);
      expect(overlapX > 0 && overlapY > 0, 'Back to top must not cover a footer link').toBe(false);
    }
    await test.info().attach('footer-layout', {
      body: JSON.stringify(metrics, null, 2),
      contentType: 'application/json',
    });
    await page.screenshot({ path: resolve(evidence, `footer-bottom-${width}.png`) });
    // A taller detail viewport keeps the unchanged sticky header outside the footer crop.
    await page.setViewportSize({ width, height: 1200 });
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await footer.screenshot({ path: resolve(evidence, `footer-${width}.png`) });
  });
}
for (const width of [390, 1440]) {
  test(`footer keyboard, accessible labels and back-to-top focus at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width < 500 ? 844 : 1000 });
    await page.goto('/');
    const footer = page.locator('.site-footer');
    const first = footer.getByRole('link', { name: /The Scott.*home/ });
    await first.focus();
    await page.keyboard.press('Tab');
    const academics = footer
      .getByRole('navigation', { name: 'Footer explore' })
      .getByRole('link')
      .first();
    await expect(academics).toBeFocused();
    expect(await academics.evaluate((link) => link.matches(':focus-visible'))).toBe(true);
    expect(await academics.evaluate((link) => getComputedStyle(link).outlineStyle)).not.toBe(
      'none',
    );
    await page.screenshot({ path: resolve(evidence, `footer-focus-${width}.png`) });
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const axe = await page.evaluate(async () =>
      window.axe.run('.site-footer', {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
      }),
    );
    await test.info().attach('axe', { body: JSON.stringify(axe), contentType: 'application/json' });
    expect(axe.violations).toEqual([]);
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.getByRole('button', { name: 'Back to top', exact: true }).click();
    await expect(page.locator('main')).toBeFocused();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  });
}
test('footer destinations and contact strings remain identical on Home, Academics and Portal', async ({
  page,
}) => {
  let baseline: Array<{ text: string; href: string | null }> | undefined;
  for (const path of ['/', '/academics', '/portal']) {
    await page.goto(path);
    const footer = page.locator('.site-footer');
    const links = await footer.locator('a').evaluateAll((items) =>
      items.map((item) => ({
        text: item.textContent?.replace(/\s+/g, ' ').trim() ?? '',
        href: item.getAttribute('href'),
      })),
    );
    if (baseline) expect(links).toEqual(baseline);
    else baseline = links;
    expect(links.map((link) => link.href)).toEqual([
      '/',
      '/academics',
      '/admissions',
      '/news',
      '/gallery',
      '/faculty',
      '/careers',
      '/contact',
      '/faq',
      '/privacy',
      '/terms',
      '/report-a-problem',
      expect.stringMatching(/^tel:/),
      expect.stringMatching(/^mailto:/),
      'https://hantalyze.com',
    ]);
    const phone = footer.locator('a[href^="tel:"]');
    await expect(phone).toHaveAttribute(
      'href',
      `tel:${(await phone.innerText()).replace(/[^+\d]/g, '')}`,
    );
    const email = footer.locator('a[href^="mailto:"]');
    await expect(email).toHaveAttribute('href', `mailto:${await email.innerText()}`);
    await expect(footer.locator('address')).not.toBeEmpty();
  }
  await page.locator('.site-footer').getByRole('link', { name: 'Academics', exact: true }).click();
  await expect(page.locator('.academic-card')).toHaveCount(12);
  await expect(page.locator('.academics-hub .pagination')).toHaveCount(0);
});
test('native footer navigation and credit remain available without JavaScript', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  try {
    await context.route('**/*', (route) => {
      const request = route.request(),
        url = new URL(request.url());
      return ['GET', 'HEAD'].includes(request.method()) &&
        url.origin === baseURL &&
        (!url.pathname.startsWith('/api/') || url.pathname.startsWith('/api/media/'))
        ? route.continue()
        : route.abort();
    });
    const page = await context.newPage();
    await page.goto('/');
    const footer = page.locator('.site-footer');
    await expect(
      footer.getByRole('link', { name: 'Hantalyze (opens in a new tab)' }),
    ).toBeVisible();
    await footer.getByRole('link', { name: 'Academics', exact: true }).click();
    await expect(page.locator('.academic-card')).toHaveCount(12);
    await expect(page.locator('.academics-hub .pagination')).toHaveCount(0);
  } finally {
    await context.close();
  }
});

for (const width of [390, 1440]) {
  test(`Hantalyze symbol and name share a sharp, keyboard-accessible external link at ${width}px`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    const shifts: number[] = [];
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const credit = page.getByRole('link', { name: 'Hantalyze (opens in a new tab)' });
    await credit.scrollIntoViewIfNeeded();
    await expect(credit.locator('img')).toBeVisible();
    const response = await page.request.get('/brand/hantalyze-symbol.png');
    expect(response.status()).toBe(200);
    const body = await response.body();
    expect(createHash('sha256').update(body).digest('hex')).toBe(
      'cf3592ca9a954f0695da5328d83e15a40eb7c6e9daad6150e57cf010a40dfd45',
    );
    await test.info().attach('brand-delivery', {
      body: JSON.stringify({
        bytes: body.length,
        sha256: createHash('sha256').update(body).digest('hex'),
        originalDimensions: [1254, 1254],
        unmodifiedOwnerAsset: true,
      }),
      contentType: 'application/json',
    });
    const height = await page
      .locator('.site-footer')
      .evaluate((el) => el.getBoundingClientRect().height);
    await page.exposeFunction('recordCreditShift', (value: number) => shifts.push(value));
    await page.evaluate(() =>
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          if (!(entry as PerformanceEntry & { hadRecentInput?: boolean }).hadRecentInput)
            window.recordCreditShift((entry as PerformanceEntry & { value: number }).value);
      }).observe({ type: 'layout-shift' }),
    );
    await credit.focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(credit).toBeFocused();
    expect(await credit.evaluate((el) => el.matches(':focus-visible'))).toBe(true);
    expect(await credit.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none');
    await page.screenshot({ path: resolve(evidence, `hantalyze-focus-${width}.png`) });
    await context.route('https://hantalyze.com/**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<!doctype html><title>Captured approved attribution destination</title><p>Read-only external-link navigation test.</p>',
      }),
    );
    for (const target of [
      credit.locator('img'),
      credit.locator('span').filter({ hasText: /^Hantalyze$/ }),
    ]) {
      const popupPromise = page.waitForEvent('popup');
      await target.click();
      const popup = await popupPromise;
      await expect(popup).toHaveURL('https://hantalyze.com/');
      expect(await popup.evaluate(() => window.opener === null)).toBe(true);
      await popup.close();
    }
    await credit.hover();
    expect(
      await page.locator('.site-footer').evaluate((el) => el.getBoundingClientRect().height),
    ).toBe(height);
    await page.waitForTimeout(200);
    expect(shifts.reduce((sum, value) => sum + value, 0)).toBe(0);
    await test.info().attach('credit-layout-shifts', {
      body: JSON.stringify(shifts),
      contentType: 'application/json',
    });
  });
}

declare global {
  interface Window {
    recordCreditShift: (value: number) => void;
  }
}

test('isolated shared-shell variant keeps the attribution symbol bounded without CMS access', async ({
  page,
}) => {
  await page.goto('/');
  // Isolated DOM styling fixture only: never authenticates to Studio or changes server state.
  await page.evaluate(() => {
    const marker = document.createElement('div');
    marker.className = 'studio-workspace';
    marker.setAttribute('data-isolated-style-fixture', 'true');
    document.querySelector('main')!.append(marker);
  });
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    const credit = page.getByRole('link', { name: 'Hantalyze (opens in a new tab)' });
    await credit.scrollIntoViewIfNeeded();
    const metrics = await credit.evaluate((el) => {
      const frame = el.querySelector('.developer-credit-logo')!.getBoundingClientRect();
      const image = el.querySelector('img')!.getBoundingClientRect();
      return {
        width: frame.width,
        height: frame.height,
        imageWidth: image.width,
        imageHeight: image.height,
        display: getComputedStyle(el).display,
        alignment: getComputedStyle(el).alignItems,
        gap: getComputedStyle(el).gap,
      };
    });
    expect(metrics.width).toBe(width < 768 ? 22 : 24);
    expect(metrics.height).toBe(metrics.width);
    expect(metrics.imageWidth).toBeLessThan(41);
    expect(metrics.imageHeight).toBeCloseTo(metrics.imageWidth, 1);
    // Inline flex containers become block-level flex items inside this flex credit row.
    expect(metrics.display).toBe('flex');
    expect(metrics.alignment).toBe('center');
    expect(metrics.gap).toBe('7px');
    await expect(credit).toHaveAttribute('href', 'https://hantalyze.com');
    await test.info().attach(`shared-shell-${width}`, {
      body: JSON.stringify(metrics),
      contentType: 'application/json',
    });
  }
});
