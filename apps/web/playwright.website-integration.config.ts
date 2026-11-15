import { defineConfig } from '@playwright/test';

// No launcher or fixture writer: an independently verified guest is required first.
if (process.platform !== 'linux' || process.env.SCOTT_INTEGRATION_READONLY !== '1')
  throw new Error('Integration browser checks require the authorized isolated Linux guest.');
export default defineConfig({
  testDir: './tests/interaction-e2e',
  workers: 1,
  retries: 0,
  maxFailures: 1,
  timeout: 90000,
  expect: { timeout: 15000 },
  outputDir: './.local/playwright/website-integration',
  reporter: [['list'], ['json', { outputFile: '../../docs/evidence/reconstruction-browser.json' }]],
  use: {
    baseURL: 'http://127.0.0.1:4640',
    viewport: { width: 1440, height: 960 },
    deviceScaleFactor: 1,
    colorScheme: 'light',
    locale: 'en-US',
    timezoneId: 'Asia/Karachi',
    trace: 'off',
    ignoreHTTPSErrors: true, // Existing isolated ERP self-signed TLS only; no host trust change.
  },
  projects: [
    {
      name: 'academics',
      testMatch: /academics-presentation\.spec\.ts/,
      use: { reducedMotion: 'reduce' },
    },
    {
      name: 'website',
      testIgnore: /academics-presentation\.spec\.ts/,
      use: { reducedMotion: 'no-preference' },
    },
  ],
});
