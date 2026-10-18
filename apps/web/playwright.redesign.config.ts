import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/redesign-e2e',
  globalSetup: './tests/redesign-e2e/global-setup.ts',
  timeout: 300000,
  expect: { timeout: 20000 },
  workers: process.env.SCOTT_REDESIGN_BASELINE === '1' ? 1 : 2,
  fullyParallel: process.env.SCOTT_REDESIGN_BASELINE !== '1',
  use: {
    baseURL: process.env.SCOTT_REDESIGN_ORIGIN ?? 'http://127.0.0.1:3000',
    screenshot: 'only-on-failure',
    trace: 'off',
  },
  reporter: [
    ['list'],
    [
      'json',
      {
        outputFile: `${process.env.SCOTT_REDESIGN_EVIDENCE_ROOT ?? '../../docs/evidence/redesign'}/${process.env.SCOTT_REDESIGN_REPORT ?? (process.env.SCOTT_REDESIGN_BASELINE === '1' ? 'before' : 'after')}-results.json`,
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
