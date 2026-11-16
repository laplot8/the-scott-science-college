import { test, expect } from '@playwright/test';

const origin = process.env.SCOTT_REDESIGN_ORIGIN ?? 'http://127.0.0.1:3000';

test.describe('Website-Wide Form Validation & Required Field Indicators', () => {
  test('Contact form displays required indicators, handles inline errors, and focuses first invalid field', async ({
    page,
  }) => {
    await page.goto(`${origin}/contact`);

    // Wait for the inquiry form to be visible
    const form = page.locator('form.inquiry-form');
    await expect(form).toBeVisible();

    // Check explanatory note
    const note = form.locator('.required-note');
    await expect(note).toBeVisible();
    await expect(note).toContainText('Fields marked');

    // Check red asterisks on required fields
    const nameLabel = form.locator('label[for="name"]');
    const nameAsterisk = nameLabel.locator('.required-indicator');
    await expect(nameAsterisk).toBeVisible();
    await expect(nameAsterisk).toHaveText('*');

    const emailLabel = form.locator('label[for="email"]');
    const emailAsterisk = emailLabel.locator('.required-indicator');
    await expect(emailAsterisk).toBeVisible();

    const categoryLabel = form.locator('label[for="category"]');
    const categoryAsterisk = categoryLabel.locator('.required-indicator');
    await expect(categoryAsterisk).toBeVisible();

    const messageLabel = form.locator('label[for="message"]');
    const messageAsterisk = messageLabel.locator('.required-indicator');
    await expect(messageAsterisk).toBeVisible();

    // Check aria-required attributes
    await expect(page.locator('#name')).toHaveAttribute('aria-required', 'true');
    await expect(page.locator('#email')).toHaveAttribute('aria-required', 'true');
    await expect(page.locator('#message')).toHaveAttribute('aria-required', 'true');

    // Try submitting without filling any field
    const submitBtn = form.locator('button[type="submit"]');
    await submitBtn.click();

    // Verify auto-focus moved to first invalid field (Name)
    await expect(page.locator('#name')).toBeFocused();

    // Verify inline errors appear
    const nameError = page.locator('#name-error');
    await expect(nameError).toBeVisible();
    await expect(nameError).toContainText('Enter your full name');
    await expect(page.locator('#name')).toHaveAttribute('aria-invalid', 'true');

    // Enter name, try submitting with invalid email format
    await page.locator('#name').fill('Muhammad Ali');
    await page.locator('#email').fill('not-an-email');
    await submitBtn.click();

    const emailError = page.locator('#email-error');
    await expect(emailError).toBeVisible();
    await expect(emailError).toContainText('Enter a valid email address');
    await expect(page.locator('#email')).toHaveAttribute('aria-invalid', 'true');

    // Check field preservation: Name is still "Muhammad Ali"
    await expect(page.locator('#name')).toHaveValue('Muhammad Ali');
  });

  test('Report a Problem form validates required inputs and preserves user state', async ({
    page,
  }) => {
    await page.goto(`${origin}/report-a-problem`);

    const form = page.locator('form.inquiry-form');
    await expect(form).toBeVisible();

    // Check explanatory note and asterisks
    await expect(form.locator('.required-note')).toBeVisible();
    await expect(form.locator('label[for="ticket-subject"] .required-indicator')).toBeVisible();
    await expect(form.locator('label[for="ticket-message"] .required-indicator')).toBeVisible();
    await expect(form.locator('label[for="ticket-email"] .required-indicator')).toBeVisible();

    // Submit empty form
    const submitBtn = form.locator('button[type="submit"]');
    await submitBtn.click();

    // Verify focus on first invalid input (Subject)
    await expect(page.locator('#ticket-subject')).toBeFocused();

    // Verify inline errors
    await expect(page.locator('#ticket-subject-error')).toBeVisible();
    await expect(page.locator('#ticket-subject')).toHaveAttribute('aria-invalid', 'true');

    // Partially fill and verify field state is preserved
    await page.locator('#ticket-subject').fill('Website layout glitch on mobile');
    await page.locator('#ticket-message').fill('Short');
    await submitBtn.click();

    await expect(page.locator('#ticket-subject')).toHaveValue('Website layout glitch on mobile');
    await expect(page.locator('#ticket-message-error')).toContainText('at least 20 characters');
  });

  test('Admission tracker validates reference and email before sending verification', async ({
    page,
  }) => {
    await page.goto(`${origin}/admissions/track`);

    const form = page.locator('section.tracking-panel form');
    await expect(form).toBeVisible();

    // Check asterisks on reference and email
    await expect(form.locator('label[for="tracking-reference"] .required-indicator')).toBeVisible();
    await expect(form.locator('label[for="tracking-email"] .required-indicator')).toBeVisible();

    // Submit without input
    const submitBtn = form.locator('button[type="submit"]');
    await submitBtn.click();

    // Verify inline error and focus on reference
    await expect(page.locator('#tracking-reference')).toBeFocused();
    await expect(page.locator('#tracking-reference-error')).toBeVisible();
    await expect(page.locator('#tracking-reference-error')).toContainText(
      'Enter your application reference',
    );

    // Enter reference but no email
    await page.locator('#tracking-reference').fill('SC-12345678-1234-4123-8123-123456789abc');
    await submitBtn.click();

    await expect(page.locator('#tracking-email-error')).toBeVisible();
    await expect(page.locator('#tracking-email-error')).toContainText('Enter the email address');
  });

  test('Studio sign-in form displays required indicators and provides inline errors', async ({
    page,
  }) => {
    await page.goto(`${origin}/studio`);

    const loginEmail = page.locator('#login-email');
    await expect(loginEmail).toBeVisible();

    // Check required asterisks on Email and Password
    const emailLabel = page.locator('label[for="login-email"]');
    await expect(emailLabel.locator('.required-indicator')).toBeVisible();

    const passwordLabel = page.locator('label[for="login-password"]');
    await expect(passwordLabel.locator('.required-indicator')).toBeVisible();

    // Submit empty form
    const submitBtn = page.locator('button:has-text("Sign in")');
    await submitBtn.click();

    // Check focus on Email and inline error
    await expect(loginEmail).toBeFocused();
    await expect(page.locator('#login-email-error')).toBeVisible();
    await expect(page.locator('#login-email-error')).toContainText(
      'Please enter your email address',
    );

    // Fill valid email format, leave password blank
    await loginEmail.fill('admin@scott.test');
    await submitBtn.click();

    await expect(page.locator('#login-password-error')).toBeVisible();
    await expect(page.locator('#login-password-error')).toContainText('Please enter your password');
  });

  test('Responsive viewport compatibility across desktop, tablet, and mobile screens', async ({
    page,
  }) => {
    const viewports = [
      { name: 'Desktop (1920x1080)', width: 1920, height: 1080 },
      { name: 'Laptop (1280x800)', width: 1280, height: 800 },
      { name: 'Tablet (768x1024)', width: 768, height: 1024 },
      { name: 'Mobile (375x667)', width: 375, height: 667 },
      { name: 'Small Mobile (320x568)', width: 320, height: 568 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`${origin}/contact`);

      const form = page.locator('form.inquiry-form');
      await expect(form).toBeVisible();

      // Trigger validation errors to verify inline error layout
      await form.locator('button[type="submit"]').click();

      // Verify no horizontal overflow of the page
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1); // 1px rounding tolerance

      // Verify required asterisks and notes are visible at this viewport
      await expect(form.locator('.required-note')).toBeVisible();
      await expect(form.locator('label[for="name"] .required-indicator')).toBeVisible();
      await expect(page.locator('#name-error')).toBeVisible();
    }
  });
});
