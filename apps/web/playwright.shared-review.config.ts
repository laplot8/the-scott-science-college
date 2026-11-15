import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';
import base from './playwright.config';

const origin = 'http://127.0.0.1:4400';
const webServer = !Array.isArray(base.webServer) ? base.webServer : undefined;
process.env.SCOTT_HOME_REVIEW_ORIGIN = origin;
process.env.SCOTT_SHARED_TEST_URI = String(webServer?.env?.MONGODB_URI);
export default defineConfig({
  ...base,
  globalSetup: './tests/e2e/setup-shared-review.ts',
  timeout: 240000,
  expect: { timeout: 20000 },
  outputDir: './.local/playwright/shared-review',
  reporter: [
    ['list'],
    [
      'json',
      {
        outputFile: `${process.env.SCOTT_SHARED_EVIDENCE_DIR ?? '../../docs/evidence/engineering-02'}/shared-results.json`,
      },
    ],
  ],
  use: { ...base.use, baseURL: origin, trace: 'off' },
  webServer: {
    ...webServer,
    command: 'node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 4400',
    url: origin,
    reuseExistingServer: false,
    timeout: 180000,
    env: {
      ...webServer?.env,
      APP_URL: origin,
      MEDIA_ROOT: resolve(import.meta.dirname, '../../content/public-assets'),
      SCOTT_NEWS_E2E: '1',
      SMTP_HOST: '127.0.0.1',
      SMTP_PORT: '1025',
      SMTP_SECURE: 'false',
      MAIL_DELIVERY_MODE: 'local',
      EMAIL_FROM: 'engineering@local.invalid',
      EDITORIAL_EMAIL: 'engineering-inbox@local.invalid',
    },
  },
});
