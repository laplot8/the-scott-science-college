import { z } from 'zod';
import { codeSchema, dateSchema, nameSchema, reasonSchema } from '../registry/schema';
import { positiveMinor, type Leg } from '../finance/money';
export const planInput = z
  .object({
    code: codeSchema,
    name: nameSchema,
    start: dateSchema,
    end: dateSchema,
    components: z
      .array(z.object({ label: nameSchema, amount: positiveMinor }).strict())
      .min(1)
      .max(20),
    syntheticOnly: z.literal(true),
    paymentsAuthorized: z.boolean(),
    reason: reasonSchema,
  })
  .strict()
  .refine((v) => v.start < v.end, 'Effective end must follow start (exclusive).');
export const chargeInput = z
  .object({
    studentId: z.uuid(),
    planId: z.uuid(),
    date: dateSchema,
    due: dateSchema,
    period: dateSchema,
    reason: reasonSchema,
  })
  .strict()
  .refine((v) => v.due >= v.date, 'Due date cannot precede billing date.');
export const paymentInput = z
  .object({
    studentId: z.uuid(),
    date: dateSchema,
    reference: codeSchema,
    amount: positiveMinor,
    allocations: z
      .array(z.object({ chargeId: z.uuid(), amount: positiveMinor }).strict())
      .min(1)
      .max(50),
    reason: reasonSchema,
  })
  .strict()
  .refine(
    (v) => new Set(v.allocations.map((a) => a.chargeId)).size === v.allocations.length,
    'Duplicate charge allocation.',
  );
export const adjustmentInput = z
  .object({
    studentId: z.uuid(),
    chargeId: z.uuid().optional(),
    originalId: z.uuid().optional(),
    kind: z.enum([
      'Concession',
      'Scholarship',
      'Adjustment',
      'Refund',
      'VoidCharge',
      'ReverseCredit',
    ]),
    amount: positiveMinor,
    reason: reasonSchema,
  })
  .strict();
export const reviewInput = z
  .object({
    version: z.int().positive(),
    decision: z.enum(['Approved', 'Rejected', 'Returned', 'Cancelled']),
    reason: reasonSchema,
  })
  .strict();
export const filters = z
  .object({
    studentId: z.uuid().optional(),
    from: dateSchema.optional(),
    to: dateSchema.optional(),
    studentSearch: z.string().trim().max(80).default(''),
    studentPage: z.coerce.number().int().min(1).max(10000).default(1),
    planPage: z.coerce.number().int().min(1).max(10000).default(1),
    approvalPage: z.coerce.number().int().min(1).max(10000).default(1),
  })
  .strict()
  .refine((v) => !v.from || !v.to || v.from <= v.to, 'Invalid due-date range.');
export type PlanInput = z.infer<typeof planInput>;
export type Adjustment = z.infer<typeof adjustmentInput>;
export interface Plan extends Omit<PlanInput, 'reason'> {
  _id: string;
  schoolId: string;
  version: number;
  proposerId: string;
  approverId: string;
  approvalId: string;
  createdAt: Date;
}
export interface Proposal {
  _id: string;
  schoolId: string;
  version: number;
  state: 'Pending' | 'Approved' | 'Rejected' | 'Returned' | 'Cancelled';
  kind: 'FeePlan' | 'FeeAdjustment';
  payload: PlanInput | Adjustment;
  proposerId: string;
  createdAt: Date;
  reviewerId?: string;
  reason?: string;
  decidedAt?: Date;
  resultId?: string;
}
export interface Entry {
  _id: string;
  schoolId: string;
  studentId: string;
  kind: 'Charge' | 'Payment' | 'Credit' | 'Refund' | 'VoidCharge' | 'ReverseCredit';
  amount: string;
  actorId: string;
  date: string;
  createdAt: Date;
  reason: string;
  legs: Leg[];
  planId?: string;
  due?: string;
  period?: string;
  reference?: string;
  originalId?: string;
  approvalId?: string;
  creditKind?: string;
}
export interface Allocation {
  _id: string;
  schoolId: string;
  studentId: string;
  eventId: string;
  chargeId: string;
  amount: string;
}
export interface Receipt {
  _id: string;
  schoolId: string;
  studentId: string;
  paymentId: string;
  number: string;
  createdAt: Date;
}
