import base from './playwright.faculty-review.config';
import { defineConfig } from '@playwright/test';
process.env.SCOTT_CARD_REVIEW = '1';
export default defineConfig({
  ...base,
  reporter: [
    ['list'],
    ['json', { outputFile: '../../docs/evidence/card-consistency/browser-results.json' }],
  ],
});
