import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { contractInput, prepareInput } from '@/server/payroll/schema';
const contract = {
  personId: randomUUID(),
  start: '2026-09-01',
  end: '2026-10-01',
  base: '100000',
  allowances: '0',
  fixedDeduction: '0',
  attendanceRule: 'PolicyPending',
  workDates: ['2026-09-30'],
  syntheticOnly: true,
  reason: 'Synthetic schema boundary',
};
it('requires explicit bounded effective work dates and policy amounts without silently inventing rules', () => {
  expect(contractInput.parse(contract).attendanceRule).toBe('PolicyPending');
  for (const bad of [
    { workDates: ['2026-10-01'] },
    { workDates: ['2026-09-30', '2026-09-30'] },
    { attendanceRule: 'PerAbsentDay' },
    { base: 1000 },
    { syntheticOnly: false },
  ])
    expect(contractInput.safeParse({ ...contract, ...bad }).success).toBe(false);
});
it('requires a complete unambiguous calendar month and unique payroll employees', () => {
  const p = {
    start: '2026-12-01',
    end: '2027-01-01',
    personIds: [contract.personId],
    reason: 'Synthetic monthly boundary',
  };
  expect(prepareInput.safeParse(p).success).toBe(true);
  expect(prepareInput.safeParse({ ...p, start: '2026-12-02' }).success).toBe(false);
  expect(
    prepareInput.safeParse({ ...p, personIds: [contract.personId, contract.personId] }).success,
  ).toBe(false);
});
