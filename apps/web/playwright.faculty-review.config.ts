import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/faculty-review-e2e',
  timeout: 180000,
  workers: 1,
  use: { baseURL: 'http://localhost:3000', screenshot: 'only-on-failure' },
  reporter: [
    ['list'],
    ['json', { outputFile: '../../docs/evidence/faculty-review/browser-results.json' }],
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
