import { expect, it } from 'vitest';
import { statusCounts, confirmInput, previewInput, policyInput } from '@/server/attendance/schema';
it('NotRecorded, Absent, Leave and Present remain separate counts', () => {
  expect(
    statusCounts([
      { status: 'NotRecorded' },
      { status: 'Present' },
      { status: 'Absent' },
      { status: 'Leave' },
    ]),
  ).toEqual({ total: 4, present: 1, absent: 1, leave: 1, notRecorded: 1 });
});
it('attendance confirmation requires literal human confirmation and version', () => {
  expect(
    confirmInput.safeParse({
      previewId: crypto.randomUUID(),
      expectedVersion: 1,
      confirm: false,
      reason: 'Synthetic confirmation',
    }).success,
  ).toBe(false);
});
it('absences accept exact institutional identifiers, never names or actor roles', () => {
  expect(
    previewInput.safeParse({
      occurrenceId: crypto.randomUUID(),
      absentCodes: ['Synthetic Alex Example'],
      reason: 'Synthetic check',
    }).success,
  ).toBe(false);
  expect(
    previewInput.safeParse({
      occurrenceId: crypto.randomUUID(),
      absentCodes: [],
      reason: 'Synthetic check',
      role: 'Principal',
    }).success,
  ).toBe(false);
});
it('demo policy windows are bounded and cannot enable live operations', () => {
  expect(
    policyInput.safeParse({
      mode: 'Period',
      initialBackdateDays: 900,
      correctionDays: 30,
      futureLeaveDays: 90,
      reason: 'Bad policy',
    }).success,
  ).toBe(false);
  expect(
    policyInput.safeParse({
      mode: 'Period',
      initialBackdateDays: 7,
      correctionDays: 30,
      futureLeaveDays: 90,
      reason: 'Synthetic policy',
      production: true,
    }).success,
  ).toBe(false);
});
