import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  exceptionDeadline,
  permittedDevelopmentException,
} from './dependency-exception-policy.mjs';
const now = Date.parse('2026-10-20T00:00:00Z');
const finding = {
  version: '3.0.3',
  dev: true,
  paths: [
    'apps__web>eslint-config-next>@next/eslint-plugin-next>fast-glob>micromatch>braces',
    'apps__erp>eslint-config-next>@next/eslint-plugin-next>fast-glob>micromatch>braces',
  ],
};
const advisory = {
  github_advisory_id: 'GHSA-vfj7-8cjw-p6xm',
  module_name: 'braces',
  patched_versions: null,
  findings: [finding],
};
test('only the owner-approved website and ERP development paths are accepted', () =>
  assert.equal(permittedDevelopmentException(advisory, now), true));
for (const [label, patch] of [
  ['runtime', { findings: [{ ...finding, dev: false }] }],
  ['other version', { findings: [{ ...finding, version: '3.0.2' }] }],
  ['unknown path', { findings: [{ ...finding, paths: ['other>braces'] }] }],
  ['patched release', { patched_versions: '3.0.4' }],
  ['different advisory', { github_advisory_id: 'GHSA-other' }],
  ['empty findings', { findings: [] }],
  ['empty paths', { findings: [{ ...finding, paths: [] }] }],
])
  test(`rejects ${label}`, () =>
    assert.equal(permittedDevelopmentException({ ...advisory, ...patch }, now), false));
test('expiry remains enforced', () =>
  assert.equal(permittedDevelopmentException(advisory, Date.parse(exceptionDeadline)), false));
