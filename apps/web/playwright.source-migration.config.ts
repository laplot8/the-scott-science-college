import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/source-migration-e2e',
  testMatch:
    process.env.SCOTT_SOURCE_PRODUCTION === '1' ? 'production.spec.ts' : 'migration.spec.ts',
  timeout: 240000,
  fullyParallel: false,
  workers: 1,
  use: { baseURL: 'http://localhost:3000', trace: 'off', screenshot: 'only-on-failure' },
  reporter: [
    ['list'],
    [
      'json',
      {
        outputFile:
          process.env.SCOTT_SOURCE_REPORT ??
          '../../docs/evidence/source-migration/browser-results.json',
      },
    ],
  ],
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        channel: process.platform === 'win32' ? 'msedge' : undefined,
      },
    },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
