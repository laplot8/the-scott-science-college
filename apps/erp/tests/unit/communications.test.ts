import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import {
  noticeInput,
  noticeEdit,
  ticketInput,
  replyInput,
  transitions,
} from '@/server/communications/schema';
it('requires explicit verified audiences, bounded dates and labelled synthetic text', () => {
  const v = {
    title: 'Synthetic notice unit',
    body: 'Synthetic notice content',
    start: '2026-10-21',
    end: '2026-10-22',
    audience: { kind: 'Section', referenceId: randomUUID(), roles: ['Student'] },
    reason: 'Synthetic unit reason',
  };
  expect(noticeInput.safeParse(v).success).toBe(true);
  expect(noticeEdit.safeParse({ ...v, version: 1 }).success).toBe(true);
  expect(noticeInput.safeParse({ ...v, end: v.start }).success).toBe(false);
  expect(
    noticeInput.safeParse({ ...v, audience: { kind: 'Section', roles: ['Student'] } }).success,
  ).toBe(false);
  expect(noticeInput.safeParse({ ...v, authorId: randomUUID() }).success).toBe(false);
});
it('support states and visibility are explicit and no closed-case transitions exist', () => {
  expect(transitions.Closed).toEqual([]);
  expect(transitions.Open).not.toContain('Closed');
  expect(
    replyInput.safeParse({ version: 1, text: 'Synthetic update', visibility: 'Everyone' }).success,
  ).toBe(false);
  expect(
    ticketInput.safeParse({
      category: 'Payroll',
      title: 'Synthetic Payroll Case',
      body: 'Synthetic text',
      assigneeIds: [randomUUID()],
    }).success,
  ).toBe(false);
});
