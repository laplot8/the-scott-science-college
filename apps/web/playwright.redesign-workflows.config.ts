import { defineConfig } from '@playwright/test';
const evidence =
  process.env.SCOTT_WORKFLOW_EVIDENCE_DIR ?? '../../docs/evidence/redesign/workflows';
Object.assign(process.env, {
  SCOTT_WEBSITE_EVIDENCE_ROOT: `${evidence}/website`,
  SCOTT_NEWS_EVIDENCE_DIR: `${evidence}/news`,
  SCOTT_MEDIA_EVIDENCE_DIR: `${evidence}/media`,
  SCOTT_CONTACT_EVIDENCE_DIR: `${evidence}/contact`,
  SCOTT_ADMISSIONS_EVIDENCE_DIR: `${evidence}/admissions`,
  SCOTT_INTAKE_EVIDENCE_DIR: `${evidence}/intake`,
  SCOTT_DIRECTORY_EVIDENCE_DIR: `${evidence}/directory`,
  SCOTT_RECRUITMENT_EVIDENCE_DIR: `${evidence}/recruitment`,
  SCOTT_SUPPORT_EVIDENCE_DIR: `${evidence}/support`,
});
const loaders = {
  website: () => import('./playwright.website.config'),
  news: () => import('./playwright.news.config'),
  media: () => import('./playwright.media.config'),
  contact: () => import('./playwright.contact-programs.config'),
  admissions: () => import('./playwright.program-admissions.config'),
  intake: () => import('./playwright.intake.config'),
  directory: () => import('./playwright.directory.config'),
  private: () => import('./playwright.private.config'),
};
const kind = process.env.SCOTT_REDESIGN_WORKFLOW ?? 'website';
if (!(kind in loaders)) throw new Error('Choose a known local regression workflow.');
const base = (await loaders[kind as keyof typeof loaders]()).default;
const server = base.webServer;
if (!server || Array.isArray(server) || !server.url)
  throw new Error('Expected one isolated test server.');
const port = new URL(server.url).port;
export default defineConfig({
  ...base,
  timeout: 240000,
  outputDir: `./.local/playwright/redesign-${kind}`,
  reporter: [['list'], ['json', { outputFile: `${evidence}/${kind}-results.json` }]],
  webServer: {
    ...server,
    env: {
      ...server.env,
      SMTP_HOST: '127.0.0.1',
      SMTP_PORT: '1025',
      SMTP_SECURE: 'false',
      SMTP_USER: '',
      SMTP_PASSWORD: '',
      EMAIL_FROM: 'engineering@local.invalid',
      EDITORIAL_EMAIL: 'engineering-inbox@local.invalid',
    },
    // Direct Node launch also lets Playwright terminate the owned server on Windows.
    command: `node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port ${port}`,
  },
});
