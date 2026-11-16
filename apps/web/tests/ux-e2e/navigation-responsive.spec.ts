import { test, expect } from '@playwright/test';

const origin = process.env.SCOTT_REDESIGN_ORIGIN ?? 'http://127.0.0.1:3000';

test.describe('Website Navigation & Responsive Hierarchy', () => {
  // Desktop Viewports
  const desktopViewports = [
    { name: '4K/FHD Desktop (1920x1080)', width: 1920, height: 1080 },
    { name: 'Standard Desktop (1440x900)', width: 1440, height: 900 },
    { name: 'Compact Laptop (1366x768)', width: 1366, height: 768 },
  ];

  for (const vp of desktopViewports) {
    test(`desktop navigation functions correctly at ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`${origin}/`);

      const desktopNav = page.locator('.desktop-nav');
      await expect(desktopNav).toBeVisible();

      // Check key top-level navigation items
      await expect(desktopNav.getByRole('link', { name: 'Home' })).toBeVisible();
      await expect(desktopNav.locator('summary', { hasText: 'About' })).toBeVisible();
      await expect(desktopNav.getByRole('link', { name: 'Academics' })).toBeVisible();
      await expect(desktopNav.getByRole('link', { name: 'Admissions' })).toBeVisible();
      await expect(desktopNav.locator('summary', { hasText: 'News' })).toBeVisible();
      await expect(desktopNav.getByRole('link', { name: 'Gallery' })).toBeVisible();
      await expect(desktopNav.getByRole('link', { name: 'Contact' })).toBeVisible();
      await expect(desktopNav.locator('summary', { hasText: 'Help' })).toBeVisible();

      // Open About dropdown: Exactly two items (About Scott and Faculty & Staff)
      const aboutSummary = desktopNav.locator('summary', { hasText: 'About' });
      await aboutSummary.click();
      const aboutPanel = aboutSummary.locator('..').locator('.dropdown-panel');
      await expect(aboutPanel).toBeVisible();
      await expect(aboutPanel.getByRole('link', { name: 'About Scott' })).toBeVisible();
      await expect(aboutPanel.getByRole('link', { name: 'Faculty & Staff' })).toBeVisible();
      await expect(aboutPanel.getByRole('link', { name: 'Our Story' })).not.toBeVisible();
      await expect(aboutPanel.getByRole('link', { name: 'Mission & Vision' })).not.toBeVisible();

      // Test single-open behavior: opening News automatically closes About
      const newsSummary = desktopNav.locator('summary', { hasText: 'News' });
      await newsSummary.click();
      await expect(aboutPanel).not.toBeVisible();
      const newsPanel = newsSummary.locator('..').locator('.dropdown-panel');
      await expect(newsPanel).toBeVisible();

      // Escape key closes open dropdown and returns focus to summary
      await page.keyboard.press('Escape');
      await expect(newsPanel).not.toBeVisible();
      await expect(newsSummary).toBeFocused();

      // Outside click closes open dropdown
      await aboutSummary.click();
      await expect(aboutPanel).toBeVisible();
      await page
        .locator('main')
        .first()
        .click({ position: { x: 50, y: 50 } });
      await expect(aboutPanel).not.toBeVisible();

      // Help dropdown contains exactly four items, no Contact Us, and is right-aligned
      const helpSummary = desktopNav.locator('summary', { hasText: 'Help' });
      await helpSummary.click();
      const helpPanel = helpSummary.locator('..').locator('.dropdown-panel');
      await expect(helpPanel).toBeVisible();
      await expect(
        helpPanel.getByRole('link', { name: 'Frequently Asked Questions' }),
      ).toBeVisible();
      await expect(helpPanel.getByRole('link', { name: 'Report a Problem' })).toBeVisible();
      await expect(helpPanel.getByRole('link', { name: 'Privacy Policy' })).toBeVisible();
      await expect(helpPanel.getByRole('link', { name: 'Terms of Use' })).toBeVisible();
      await expect(helpPanel.getByRole('link', { name: 'Contact Us' })).not.toBeVisible();

      const panelBox = await helpPanel.boundingBox();
      expect(panelBox).not.toBeNull();
      if (panelBox) {
        expect(panelBox.x + panelBox.width).toBeLessThanOrEqual(vp.width + 2);
      }
    });
  }

  // Tablet & Mobile Viewports
  const tabletAndMobileViewports = [
    { name: 'Tablet Landscape (1024x768)', width: 1024, height: 768 },
    { name: 'Tablet Portrait (768x1024)', width: 768, height: 1024 },
    { name: 'Large Mobile (430x932)', width: 430, height: 932 },
    { name: 'Standard Mobile (390x844)', width: 390, height: 844 },
    { name: 'Android Common (360x800)', width: 360, height: 800 },
    { name: 'Small Mobile (320x568)', width: 320, height: 568 },
  ];

  for (const vp of tabletAndMobileViewports) {
    test(`mobile accordion navigation drawer functions correctly at ${vp.name}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`${origin}/`);

      // Desktop nav should be hidden, mobile toggle button visible
      await expect(page.locator('.desktop-nav')).not.toBeVisible();
      const menuTrigger = page.getByRole('button', { name: 'Open menu' });
      await expect(menuTrigger).toBeVisible();

      // Open drawer
      await menuTrigger.click();
      const dialog = page.getByRole('dialog', { name: 'Main navigation' });
      await expect(dialog).toBeVisible();
      await expect(menuTrigger).toHaveAttribute('aria-expanded', 'true');

      // Verify body scroll lock
      const overflow = await page.evaluate(
        () => getComputedStyle(document.documentElement).overflow,
      );
      expect(overflow).toBe('hidden');

      // Check direct links exist in mobile drawer
      await expect(dialog.getByRole('link', { name: 'Home' })).toBeVisible();
      await expect(dialog.getByRole('link', { name: 'Academics', exact: true })).toBeVisible();
      await expect(dialog.getByRole('link', { name: 'Admissions', exact: true })).toBeVisible();
      await expect(dialog.getByRole('link', { name: 'Gallery' })).toBeVisible();
      await expect(dialog.getByRole('link', { name: 'Contact' })).toBeVisible();
      await expect(dialog.getByRole('link', { name: 'Portal' })).toBeVisible();

      // Standalone Faculty link removed from drawer (now under About)
      await expect(dialog.getByRole('link', { name: 'Faculty', exact: true })).toHaveCount(0);

      // Accordion buttons: Only About, News, Help have accordions. Academics and Admissions are direct links.
      const aboutToggle = dialog.getByRole('button', { name: 'Toggle About submenu' });
      const newsToggle = dialog.getByRole('button', { name: 'Toggle News submenu' });
      const helpToggle = dialog.getByRole('button', { name: 'Toggle Help submenu' });

      await expect(aboutToggle).toBeVisible();
      await expect(newsToggle).toBeVisible();
      await expect(helpToggle).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'Toggle Academics submenu' })).toHaveCount(0);
      await expect(dialog.getByRole('button', { name: 'Toggle Admissions submenu' })).toHaveCount(
        0,
      );

      // Expand About accordion: exactly two items
      await aboutToggle.click();
      await expect(aboutToggle).toHaveAttribute('aria-expanded', 'true');
      const aboutPanel = dialog.locator('#mobile-accordion-about');
      await expect(aboutPanel).toBeVisible();
      await expect(aboutPanel.getByRole('link', { name: 'About Scott' })).toBeVisible();
      await expect(aboutPanel.getByRole('link', { name: 'Faculty & Staff' })).toBeVisible();

      // Test single-expanded accordion: expanding News collapses About
      await newsToggle.click();
      await expect(newsToggle).toHaveAttribute('aria-expanded', 'true');
      await expect(aboutToggle).toHaveAttribute('aria-expanded', 'false');
      await expect(aboutPanel).not.toBeVisible();
      const newsPanel = dialog.locator('#mobile-accordion-news');
      await expect(newsPanel).toBeVisible();
      await expect(newsPanel.getByRole('link', { name: 'News & Announcements' })).toBeVisible();

      // Verify touch target sizes >= 44px
      const toggleBox = await newsToggle.boundingBox();
      expect(toggleBox!.height).toBeGreaterThanOrEqual(44);

      const link = newsPanel.getByRole('link', { name: 'News & Announcements' });
      const linkBox = await link.boundingBox();
      expect(linkBox!.height).toBeGreaterThanOrEqual(44);

      // Escape key closes drawer and restores focus to menu trigger
      await page.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
      await expect(menuTrigger).toBeFocused();
      await expect(menuTrigger).toHaveAttribute('aria-expanded', 'false');

      // Verify body scroll lock released
      const overflowReleased = await page.evaluate(
        () => getComputedStyle(document.documentElement).overflow,
      );
      expect(overflowReleased).not.toBe('hidden');
    });
  }

  test('editorial studio footer is unmounted while public pages preserve marketing footer', async ({
    page,
  }) => {
    // 1. Public homepage has footer
    await page.goto(`${origin}/`);
    await expect(page.locator('.site-footer')).toBeVisible();
    await expect(page.locator('.site-footer')).toContainText('The Scott Science College');

    // 2. Public /about has footer
    await page.goto(`${origin}/about`);
    await expect(page.locator('.site-footer')).toBeVisible();

    // 3. Studio login page has NO footer in DOM
    await page.goto(`${origin}/studio`);
    await expect(page.locator('.site-footer')).toHaveCount(0);
    await expect(page.locator('footer')).toHaveCount(0);

    // 4. Nested studio route has NO footer in DOM
    await page.goto(`${origin}/studio/gallery`);
    await expect(page.locator('.site-footer')).toHaveCount(0);
    await expect(page.locator('footer')).toHaveCount(0);
  });
});
