import { z } from 'zod';
// Canonical unsigned integer paisa strings at storage/JSON boundaries. No Number conversion.
export const MAX_MONEY = 999999999999999n;
export const minor = z
  .string()
  .regex(/^(0|[1-9]\d{0,14})$/)
  .refine((v) => BigInt(v) <= MAX_MONEY);
export const positiveMinor = minor.refine((v) => BigInt(v) > 0n, 'Amount must be positive paisa.');
export function exact(value: bigint): string {
  if (value > MAX_MONEY || value < -MAX_MONEY) throw new Error('MONEY_BOUND_EXCEEDED');
  return value.toString();
}
export function pkr(value: string) {
  const n = BigInt(value),
    a = n < 0n ? -n : n;
  return `${n < 0n ? '-' : ''}PKR ${a / 100n}.${(a % 100n).toString().padStart(2, '0')}`;
}
export function toMinor(value: string) {
  if (!/^(0|[1-9]\d{0,12})(\.\d{1,2})?$/.test(value))
    throw new Error('Use exact PKR with at most two decimal places.');
  const [whole, fraction = ''] = value.split('.');
  return positiveMinor.parse(exact(BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))));
}
export interface Leg {
  account: string;
  delta: string;
}
export function balanced(legs: Leg[]) {
  if (
    legs.length < 2 ||
    legs.some((l) => !/^-?(0|[1-9]\d{0,14})$/.test(l.delta)) ||
    legs.reduce((s, l) => s + BigInt(l.delta), 0n) !== 0n
  )
    throw new Error('UNBALANCED_JOURNAL');
  legs.forEach((l) => exact(BigInt(l.delta)));
  return legs;
}
