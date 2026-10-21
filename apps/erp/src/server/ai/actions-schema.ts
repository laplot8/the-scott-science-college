import { z } from 'zod';
import { previewInput, leaveInput, reviewInput } from '../attendance/schema';
import { itemInput } from '../learning/schema';
import { noticeInput, ticketInput } from '../communications/schema';
import { reviewInput as feeReview } from '../fees/schema';
import { reportRequest } from '../reports/schema';
const envelope = <const N extends string, T extends z.ZodType>(tool: N, input: T) =>
  z.object({ tool: z.literal(tool), input, conversationId: z.uuid().optional() }).strict();
export const actionInput = z.discriminatedUnion('tool', [
  envelope('requestScopedReport', reportRequest),
  envelope('recordAttendance', previewInput),
  envelope('requestOwnLeave', leaveInput),
  envelope(
    'createDiaryDraft',
    itemInput.refine((v) => v.kind === 'Diary', 'Only diary drafts are allowed.'),
  ),
  envelope('draftNotice', noticeInput),
  envelope(
    'prepareOfficeRequest',
    ticketInput.refine(
      (v) => ['General', 'Technical'].includes(v.category),
      'Use the governed sensitive support workflow for private academic/payroll cases.',
    ),
  ),
  envelope(
    'reviewLeaveRequest',
    z
      .object({
        id: z.uuid(),
        decision: reviewInput.refine(
          (v) => v.decision !== 'Cancelled',
          'Use the manual cancellation workflow.',
        ),
      })
      .strict(),
  ),
  envelope(
    'reviewFeeRequest',
    z
      .object({
        id: z.uuid(),
        decision: feeReview.refine(
          (v) => ['Approved', 'Rejected'].includes(v.decision),
          'Select independent approval or rejection.',
        ),
      })
      .strict(),
  ),
]);
export type ActionInput = z.infer<typeof actionInput>;
export const confirmationInput = z
  .object({ id: z.uuid(), token: z.string().regex(/^[a-f0-9]{96}$/), confirm: z.literal(true) })
  .strict();
export const cancellationInput = z.object({ id: z.uuid() }).strict();
