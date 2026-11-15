import { expect, it } from 'vitest';
import { assertTarget } from '../../scripts/local.mjs';
for (const name of [
  'scott_local',
  'production',
  'scott_erp_prod',
  'admin',
  'scott_erp_test_../scott_local',
  '',
])
  it(`refuses reset target ${name}`, () =>
    expect(() => assertTarget(name, 'LOCAL_TEST')).toThrow());
it('rejects a mismatched local mode', () =>
  expect(() => assertTarget('scott_erp_demo', 'LOCAL_TEST')).toThrow());
it('accepts explicit synthetic boundaries', () => {
  expect(() => assertTarget('scott_erp_demo', 'DEMO')).not.toThrow();
  expect(() => assertTarget('scott_erp_test_identity', 'LOCAL_TEST')).not.toThrow();
});
