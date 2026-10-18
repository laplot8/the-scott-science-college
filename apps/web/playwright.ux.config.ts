import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/ux-e2e',
  globalSetup: './tests/redesign-e2e/global-setup.ts',
  timeout: 120000,
  expect: { timeout: 20000 },
  workers: 1,
  outputDir: './.local/playwright/ux-refinement',
  reporter: [
    ['list'],
    [
      'json',
      {
        outputFile: `../../docs/evidence/ux-refinement/${process.env.SCOTT_UX_REPORT ?? 'interactions'}.json`,
      },
    ],
  ],
  use: {
    baseURL: process.env.SCOTT_REDESIGN_ORIGIN ?? 'http://127.0.0.1:4500',
    trace: 'off',
    screenshot: 'only-on-failure',
  },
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
