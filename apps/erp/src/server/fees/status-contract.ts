import { z } from 'zod';
import { codeSchema, dateSchema, nameSchema } from '../registry/schema';

export const feeStudentSearchLimit = 8;
const paymentStatuses = z.enum(['Paid', 'Unpaid', 'Partial', 'SettledByCredit', 'NoCharge']);

export const statusFilters = z.strictObject({ studentId: z.uuid(), period: dateSchema });
export const paymentStatusResponse = statusFilters.extend({ status: paymentStatuses });
export type PaymentStatus = z.infer<typeof paymentStatuses>;

export const feeStudentSearch = z.strictObject({
  q: z.string().trim().min(2).max(80),
  period: dateSchema,
});
export const feeStudentSearchResponse = z.strictObject({
  period: dateSchema,
  rows: z
    .array(z.strictObject({ studentId: z.uuid(), name: nameSchema, code: codeSchema }))
    .max(feeStudentSearchLimit),
  more: z.boolean(),
});
