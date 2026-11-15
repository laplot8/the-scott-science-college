import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/ux-e2e',
  testMatch: 'navigation-responsive.spec.ts',
  workers: 1,
  timeout: 60000,
  expect: { timeout: 15000 },
  use: {
    baseURL: process.env.SCOTT_REDESIGN_ORIGIN ?? 'http://127.0.0.1:3000',
    trace: 'off',
    ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
  },
});
