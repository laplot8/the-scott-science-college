import { z } from 'zod';
import { dateSchema, nameSchema, reasonSchema, codeSchema } from '../registry/schema';
import { minor, positiveMinor, type Leg } from '../finance/money';
const id = z.uuid();
export const contractInput = z
  .object({
    personId: id,
    start: dateSchema,
    end: dateSchema,
    base: positiveMinor,
    allowances: minor,
    fixedDeduction: minor,
    attendanceRule: z.enum(['PolicyPending', 'NoDeduction', 'PerAbsentDay']),
    absentDayDeduction: minor.optional(),
    extraLectureRate: minor.optional(),
    workDates: z.array(dateSchema).min(1).max(366),
    syntheticOnly: z.literal(true),
    reason: reasonSchema,
  })
  .strict()
  .refine(
    (v) =>
      v.start < v.end &&
      v.workDates.every((d) => d >= v.start && d < v.end) &&
      new Set(v.workDates).size === v.workDates.length,
    'Contract dates must be unique and within its effective interval.',
  )
  .refine(
    (v) => v.attendanceRule !== 'PerAbsentDay' || v.absentDayDeduction !== undefined,
    'Explicit absent-day amount is required.',
  );
export const adjustmentInput = z
  .object({
    personId: id,
    periodStart: dateSchema,
    kind: z.enum(['Bonus', 'Increment', 'Deduction']),
    amount: positiveMinor,
    originalLineId: id.optional(),
    reason: reasonSchema,
  })
  .strict();
export const prepareInput = z
  .object({
    start: dateSchema,
    end: dateSchema,
    personIds: z.array(id).min(1).max(50),
    reason: reasonSchema,
  })
  .strict()
  .refine((v) => new Set(v.personIds).size === v.personIds.length, 'Duplicate employee.')
  .refine((v) => {
    const next = new Date(`${v.start}T00:00:00Z`);
    next.setUTCMonth(next.getUTCMonth() + 1);
    return v.start.endsWith('-01') && v.end === next.toISOString().slice(0, 10);
  }, 'Synthetic payroll uses a complete calendar month, end exclusive.');
export const transitionInput = z
  .object({ version: z.int().positive(), reason: reasonSchema })
  .strict();
export const reviewInput = transitionInput
  .extend({ decision: z.enum(['Approved', 'Rejected', 'Returned']) })
  .strict();
export const payInput = transitionInput
  .extend({ reference: codeSchema, date: dateSchema })
  .strict();
export type ContractInput = z.infer<typeof contractInput>;
export type AdjustmentInput = z.infer<typeof adjustmentInput>;
export interface Contract extends Omit<ContractInput, 'reason'> {
  _id: string;
  schoolId: string;
  version: number;
  proposerId: string;
  approverId: string;
  approvalId: string;
  createdAt: Date;
}
export interface SalaryAdjustment extends AdjustmentInput {
  _id: string;
  schoolId: string;
  proposerId: string;
  approverId: string;
  approvalId: string;
  createdAt: Date;
}
export interface PayrollApproval {
  _id: string;
  schoolId: string;
  version: number;
  state: 'Pending' | 'Approved' | 'Rejected' | 'Returned';
  kind: 'SalaryContractVersion' | 'SalaryAdjustmentRequest';
  payload: ContractInput | AdjustmentInput;
  proposerId: string;
  createdAt: Date;
  reviewerId?: string;
  decisionReason?: string;
  resultId?: string;
}
export interface AttendanceSnapshot {
  id: string;
  version: number;
  date: string;
  status: string;
  verifiedBy?: string;
}
export interface DraftLine {
  personId: string;
  ownerId: string;
  name: string;
  status: 'Ready' | 'PolicyPending';
  blockers: string[];
  contractId?: string;
  contractVersion?: number;
  base: string;
  allowances: string;
  deductions: string;
  extraBonus: string;
  adjustments: string;
  total: string;
  attendance: AttendanceSnapshot[];
  workDates: string[];
  extraIds: string[];
  adjustmentIds: string[];
  sourceHash: string;
}
export interface PayrollRun {
  _id: string;
  schoolId: string;
  version: number;
  periodId: string;
  start: string;
  end: string;
  state: 'Draft' | 'Submitted' | 'Approved' | 'Paid' | 'Void';
  proposerId: string;
  lines: DraftLine[];
  sourceHash: string;
  createdAt: Date;
  reviewerId?: string;
  decisionReason?: string;
  paidAt?: Date;
  paymentReference?: string;
}
export interface PayrollPeriod {
  _id: string;
  schoolId: string;
  start: string;
  end: string;
  syntheticOnly: true;
}
export interface PayrollLine extends DraftLine {
  _id: string;
  schoolId: string;
  runId: string;
  periodId: string;
  start: string;
  end: string;
  approvedBy: string;
  approvedAt: Date;
}
export interface PayEvent {
  _id: string;
  schoolId: string;
  kind: 'PayrollApproved' | 'PayrollPaid' | 'ExpenseApproved' | 'ExpensePaid' | 'ExpenseReversed';
  sourceId: string;
  amount: string;
  date: string;
  actorId: string;
  reference?: string;
  originalId?: string;
  legs: Leg[];
  createdAt: Date;
}
export const replacementInput = z
  .object({ absenceId: id, occurrenceId: id, teacherId: id, reason: reasonSchema })
  .strict();
export const claimInput = transitionInput
  .extend({
    evidence: z
      .string()
      .trim()
      .min(10)
      .max(1000)
      .regex(/^Synthetic /),
  })
  .strict();
export interface ExtraLecture {
  _id: string;
  schoolId: string;
  version: number;
  absenceId: string;
  absenceVersion: number;
  occurrenceId: string;
  teacherId: string;
  ownerId: string;
  assignerId: string;
  date: string;
  startMinute: number;
  endMinute: number;
  state: 'Assigned' | 'Claimed' | 'Verified' | 'Cancelled';
  createdAt: Date;
  claimantId?: string;
  evidence?: string;
  verifierId?: string;
  notificationReadAt?: Date;
}
export interface ExtraVerification {
  _id: string;
  schoolId: string;
  assignmentId: string;
  teacherId: string;
  ownerId: string;
  date: string;
  absenceId: string;
  absenceVersion: number;
  occurrenceId: string;
  verifierId: string;
  createdAt: Date;
}
export const expenseInput = z
  .object({
    amount: positiveMinor,
    category: nameSchema,
    vendor: nameSchema,
    date: dateSchema,
    reason: reasonSchema,
    syntheticOnly: z.literal(true),
  })
  .strict();
export const expenseReverse = transitionInput
  .extend({
    reasonCode: z.enum(['Duplicate', 'CancelledCommitment', 'ReturnedFunds', 'EntryError']),
    reference: codeSchema.optional(),
    date: dateSchema,
  })
  .strict();
export interface Expense {
  _id: string;
  schoolId: string;
  version: number;
  amount: string;
  category: string;
  vendor: string;
  date: string;
  authorId: string;
  state: 'Pending' | 'Approved' | 'Rejected' | 'Returned' | 'Paid' | 'Reversed';
  createdAt: Date;
  approverId?: string;
  decisionReason?: string;
  reversalOf?: string;
  originalVersion?: number;
  reasonCode?: string;
  refundReference?: string;
}
