import { expect, it } from 'vitest';
import {
  balanced,
  exact,
  pkr,
  toMinor,
  minor,
  positiveMinor,
  MAX_MONEY,
} from '@/server/finance/money';
it('parses and formats exact paisa without binary rounding', () => {
  expect(toMinor('9999999999999.99')).toBe('999999999999999');
  expect(toMinor('0.10')).toBe('10');
  expect(toMinor('0.00', true)).toBe('0');
  expect(pkr('1001')).toBe('PKR 10.01');
  expect(pkr('-1')).toBe('-PKR 0.01');
  for (const bad of ['1e3', '1.001', '-1', 'NaN', '01', '0', '10000000000000.00'])
    expect(() => toMinor(bad)).toThrow();
  expect(minor.safeParse(100).success).toBe(false);
  for (const value of ['NaN', '1.1', '1e3', '-1', '001', '1000000000000000']) {
    expect(minor.safeParse(value).success).toBe(false);
    expect(positiveMinor.safeParse(value).success).toBe(false);
  }
  expect(() => exact(MAX_MONEY + 1n)).toThrow();
});
it('rejects any unbalanced or malformed control journal', () => {
  expect(
    balanced([
      { account: 'AR', delta: '101' },
      { account: 'Cash', delta: '-101' },
    ]),
  ).toHaveLength(2);
  expect(() =>
    balanced([
      { account: 'AR', delta: '101' },
      { account: 'Cash', delta: '-100' },
    ]),
  ).toThrow();
  expect(() =>
    balanced([
      { account: 'AR', delta: '1.1' },
      { account: 'Cash', delta: '-1.1' },
    ]),
  ).toThrow();
});
