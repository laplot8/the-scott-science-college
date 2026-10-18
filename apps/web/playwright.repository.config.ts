import { defineConfig, devices } from '@playwright/test';

const origin = process.env.SCOTT_REPOSITORY_ORIGIN ?? 'http://127.0.0.1:3000';
if (!['localhost', '127.0.0.1'].includes(new URL(origin).hostname))
  throw new Error('Repository acceptance requires a local preview.');

export default defineConfig({
  testDir: './tests/repository-e2e',
  timeout: 120000,
  expect: { timeout: 20000 },
  workers: 1,
  outputDir: './.local/playwright/repository',
  reporter: [
    ['list'],
    ['json', { outputFile: '../../docs/evidence/repository-04/browser-results.json' }],
  ],
  use: { baseURL: origin, trace: 'off' },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
      },
    },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
