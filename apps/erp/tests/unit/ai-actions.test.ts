import { it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { actionInput, confirmationInput } from '@/server/ai/actions-schema';
it('rejects model-authored authority, arbitrary write tools and unconfirmed actions', () => {
  for (const tool of ['paySalary', 'setGrade', 'deleteStudent', '$where'])
    expect(actionInput.safeParse({ tool, input: {} }).success).toBe(false);
  expect(
    confirmationInput.safeParse({ id: randomUUID(), token: '0'.repeat(96), confirm: false })
      .success,
  ).toBe(false);
  expect(
    actionInput.safeParse({
      tool: 'recordAttendance',
      role: 'Principal',
      input: { occurrenceId: randomUUID(), absentCodes: [], reason: 'Synthetic safe reason' },
    }).success,
  ).toBe(false);
});
