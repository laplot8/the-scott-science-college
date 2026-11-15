import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { itemInput, submissionInput, submitInput, policyInput } from '@/server/learning/schema';
it('requires an assignment deadline strictly after publication', () => {
  const v = {
    occurrenceId: randomUUID(),
    kind: 'Assignment',
    title: 'Synthetic work',
    body: 'Synthetic local homework',
    publishAt: '2026-10-19T10:00:00+05:00',
    reason: 'Synthetic validation',
  };
  expect(itemInput.safeParse(v).success).toBe(false);
  expect(itemInput.safeParse({ ...v, dueAt: '2026-10-19T09:59:00+05:00' }).success).toBe(false);
  expect(itemInput.safeParse({ ...v, dueAt: '2026-10-20T10:00:00+05:00' }).success).toBe(true);
});
it('rejects forged student identity and requires explicit submission confirmation', () => {
  expect(
    submissionInput.safeParse({
      itemId: randomUUID(),
      text: 'Synthetic work',
      studentId: randomUUID(),
    }).success,
  ).toBe(false);
  expect(submitInput.safeParse({ version: 1, confirm: false }).success).toBe(false);
  expect(submitInput.safeParse({ version: 1, confirm: true }).success).toBe(true);
});
it('bounds synthetic cutoffs and withholds assignment fields from diary', () => {
  expect(
    policyInput.safeParse({
      version: 1,
      editDays: 31,
      lateMode: 'Allow',
      reason: 'Synthetic policy',
    }).success,
  ).toBe(false);
  expect(
    itemInput.safeParse({
      occurrenceId: randomUUID(),
      kind: 'Diary',
      title: 'Synthetic diary',
      body: 'Synthetic content',
      publishAt: '2026-10-19T10:00:00Z',
      dueAt: '2026-10-20T10:00:00Z',
      reason: 'Synthetic diary',
    }).success,
  ).toBe(false);
});
