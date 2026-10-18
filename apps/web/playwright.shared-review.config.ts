import { defineConfig } from '@playwright/test';
import base from './playwright.config';
export default defineConfig({
  ...base,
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
  use: { ...base.use, baseURL: 'http://localhost:4400', trace: 'off' },
  webServer: {
    ...base.webServer,
    command: 'node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 4400',
    url: 'http://localhost:4400/',
    reuseExistingServer: false,
    timeout: 180000,
    env: {
      ...(!Array.isArray(base.webServer) ? base.webServer?.env : {}),
      APP_URL: 'http://localhost:4400',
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
