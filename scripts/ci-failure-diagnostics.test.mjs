import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeReport } from './ci-failure-diagnostics.mjs';
import { probeRenderer, safeFailure } from '../apps/erp/scripts/report-runtime-diagnostics.mjs';

test('retains exact source/count evidence without copying credentials, fixtures or attachments', () => {
  const privateValue = 'unit-secret';
  const report = {
    config: { token: privateValue },
    suites: [
      {
        specs: [
          {
            file: '/runner/project/apps/web/tests/contact-programs-e2e/contact-programs.spec.ts',
            line: 180,
            title: privateValue,
            tests: [
              {
                results: [
                  {
                    status: 'failed',
                    attachments: [{ body: privateValue }],
                    errors: [
                      {
                        message: `Error: expect(locator).toHaveCount(expected) failed\nExpected: 2\nReceived: 5\nCookie: ${privateValue}\nprivate-person@invalid.test`,
                        stack:
                          '/runner/project/apps/web/tests/contact-programs-e2e/contact-programs.spec.ts:255:7',
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
  const clean = sanitizeReport(report);
  const error = clean.failures[0].errors[0];
  assert.deepEqual(error.location, {
    file: 'apps/web/tests/contact-programs-e2e/contact-programs.spec.ts',
    line: 255,
    column: 7,
  });
  assert.equal(error.expectedCount, 2);
  assert.equal(error.receivedCount, 5);
  assert.equal(error.assertion, 'toHaveCount');
  assert.doesNotMatch(
    JSON.stringify(clean),
    /unit-secret|invalid\.test|Cookie|attachments|title|runner\/project/,
  );
});
test('exposes approved locator labels but withholds arbitrary expected/received strings', () => {
  const clean = sanitizeReport({
    suites: [
      {
        specs: [
          {
            tests: [
              {
                results: [
                  {
                    status: 'timedOut',
                    errors: [
                      {
                        message:
                          'locator.click: Test timeout\ngetByRole(button, name: /Open photograph:/)\nExpected: unit-secret\nReceived: private value',
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  });
  assert.deepEqual(clean.failures[0].errors[0].publicLabels, ['Open photograph:']);
  assert.equal(clean.failures[0].errors[0].expectedCount, null);
  assert.doesNotMatch(JSON.stringify(clean), /unit-secret|private value/);
});
test('renderer failure classification never exposes internal error text', () => {
  const flags = safeFailure(Error('No usable sandbox; private-path; unit-secret'));
  assert.equal(flags.sandboxUnavailable, true);
  assert.doesNotMatch(JSON.stringify(flags), /private-path|unit-secret/);
});
test('probe preserves sandbox/network restrictions and uploads no PDF or source bytes', async () => {
  let closed = false;
  const result = await probeRenderer({
    executable: async () => true,
    load: async () => ({ 'NotoSans.ttf': 'unit-data', 'NotoNaskhArabic.ttf': 'unit-data' }),
    launch: async (options) => {
      assert.deepEqual(options, { headless: true, chromiumSandbox: true });
      return {
        newContext: async (options) => {
          assert.deepEqual(options, {
            javaScriptEnabled: false,
            serviceWorkers: 'block',
            offline: true,
          });
          return {
            route: async () => {},
            newPage: async () => ({
              setContent: async () => {},
              evaluate: async () => {},
              pdf: async () => Buffer.from('%PDF-synthetic-unit'),
            }),
          };
        },
        close: async () => {
          closed = true;
        },
      };
    },
  });
  assert.equal(result.ok, true);
  assert.equal(closed, true);
  assert.doesNotMatch(JSON.stringify(result), /unit-data|%PDF|unit-secret/);
});

test('keeps numeric source metadata and fixed HTTP status evidence without private snippets', () => {
  const clean = sanitizeReport({
    suites: [
      {
        specs: [
          {
            tests: [
              {
                results: [
                  {
                    status: 'failed',
                    errors: [
                      {
                        message:
                          'Error: expect(received).toBe(expected)\nExpected: 200\nReceived: 503\nunit-secret',
                        location: {
                          file: '/runner/private/apps/web/tests/intake-e2e/intake.spec.ts',
                          line: 42,
                          column: 7,
                        },
                        snippet: 'expect(response.status()).toBe(200); private-cookie unit-secret',
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  });
  const error = clean.failures[0].errors[0];
  assert.equal(error.location.line, 42);
  assert.equal(error.assertion, 'toBe');
  assert.equal(error.expectedHttpStatus, 200);
  assert.equal(error.receivedHttpStatus, 503);
  assert.doesNotMatch(JSON.stringify(clean), /private-cookie|unit-secret|runner\/private|snippet/);
});
test('never copies arbitrary numeric secrets as HTTP status evidence', () => {
  const clean = sanitizeReport({
    suites: [
      {
        specs: [
          {
            tests: [
              {
                results: [
                  {
                    status: 'failed',
                    errors: [
                      {
                        message:
                          'expect(received).toBe(expected)\nExpected: 123456\nReceived: 654321',
                        snippet: 'response.status()',
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  });
  assert.equal(clean.failures[0].errors[0].expectedHttpStatus, null);
  assert.equal(clean.failures[0].errors[0].receivedHttpStatus, null);
  assert.doesNotMatch(JSON.stringify(clean), /123456|654321/);
});
