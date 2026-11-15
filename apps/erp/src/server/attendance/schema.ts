import { z } from 'zod';
import { dateSchema, reasonSchema, codeSchema } from '../registry/schema';
export const attendanceStatuses = ['Present', 'Absent', 'Leave', 'NotRecorded'] as const;
export type Status = (typeof attendanceStatuses)[number];
export const policyInput = z
  .object({
    mode: z.enum(['Period', 'Day']),
    initialBackdateDays: z.number().int().min(0).max(30),
    correctionDays: z.number().int().min(0).max(90),
    futureLeaveDays: z.number().int().min(1).max(366),
    reason: reasonSchema,
  })
  .strict();
export interface AttendancePolicy {
  _id: string;
  schoolId: string;
  version: number;
  active: boolean;
  syntheticOnly: true;
  mode: 'Period' | 'Day';
  initialBackdateDays: number;
  correctionDays: number;
  futureLeaveDays: number;
  createdAt: Date;
}
export interface AttendanceSession {
  _id: string;
  schoolId: string;
  occurrenceId: string;
  sectionId: string;
  subjectId: string;
  date: string;
  teacherUserId: string;
  policyId: string;
  state: 'Open' | 'Locked';
  version: number;
  roster: { studentId: string; code: string; name: string; enrollmentId: string }[];
  confirmedAt?: Date;
  confirmedBy?: string;
}
export interface StudentAttendance {
  _id: string;
  schoolId: string;
  sessionId: string;
  studentId: string;
  ownerId?: string;
  status: Status;
  leaveId?: string;
  version: number;
  recordedAt: Date;
}
export interface Preview {
  _id: string;
  schoolId: string;
  sessionId: string;
  actorId: string;
  tokenHash: string;
  policyId: string;
  expectedVersion: number;
  fingerprint: string;
  absentCodes: string[];
  rows: {
    studentId: string;
    ownerId?: string;
    code: string;
    name: string;
    enrollmentId: string;
    status: Status;
    leaveId?: string;
  }[];
  expiresAt: Date;
  consumedAt?: Date;
}
export interface LeaveRequest {
  _id: string;
  schoolId: string;
  personId: string;
  personKind: 'Student' | 'Teacher' | 'Staff';
  ownerId: string;
  start: string;
  end: string;
  reasonEncrypted: string;
  evidenceEncrypted: string;
  state: 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';
  version: number;
  createdAt: Date;
  reviewerId?: string;
  reviewedAt?: Date;
}
export interface EmployeeAttendance {
  _id: string;
  schoolId: string;
  personId: string;
  ownerId: string;
  kind: 'Teacher' | 'Staff';
  date: string;
  status: Status;
  leaveId?: string;
  state: 'PendingVerification' | 'Verified' | 'Rejected';
  version: number;
  submittedBy: string;
  verifiedBy?: string;
  createdAt: Date;
}
export interface Correction {
  _id: string;
  schoolId: string;
  sessionId: string;
  proposerId: string;
  expectedSessionVersion: number;
  changes: { studentId: string; status: Status; leaveId?: string }[];
  reasonEncrypted: string;
  state: 'Pending' | 'Approved' | 'Rejected';
  version: number;
  createdAt: Date;
  reviewerId?: string;
}
export interface EmployeeCorrection {
  _id: string;
  schoolId: string;
  employeeId: string;
  proposerId: string;
  ownerId: string;
  expectedVersion: number;
  status: Status;
  state: 'Pending' | 'Approved' | 'Rejected';
  version: number;
  reasonEncrypted: string;
  createdAt: Date;
}
export const previewInput = z
  .object({
    occurrenceId: z.uuid(),
    absentCodes: z.array(codeSchema).max(200),
    reason: reasonSchema,
  })
  .strict();
export const confirmInput = z
  .object({
    previewId: z.uuid(),
    expectedVersion: z.number().int().positive(),
    confirm: z.literal(true),
    reason: reasonSchema,
  })
  .strict();
export const leaveInput = z
  .object({
    personId: z.uuid(),
    start: dateSchema,
    end: dateSchema,
    reason: reasonSchema,
    evidence: z.string().trim().max(2000).default(''),
  })
  .strict();
export const reviewInput = z
  .object({
    expectedVersion: z.number().int().positive(),
    decision: z.enum(['Approved', 'Rejected', 'Cancelled']),
    reason: reasonSchema,
  })
  .strict();
export const employeeInput = z
  .object({
    personId: z.uuid(),
    date: dateSchema,
    status: z.enum(attendanceStatuses),
    reason: reasonSchema,
  })
  .strict();
export const correctionInput = z
  .object({
    sessionId: z.uuid(),
    expectedVersion: z.number().int().positive(),
    changes: z
      .array(z.object({ studentId: z.uuid(), status: z.enum(attendanceStatuses) }).strict())
      .min(1)
      .max(200),
    reason: reasonSchema,
  })
  .strict();
export function statusCounts(rows: { status: Status }[]) {
  return {
    total: rows.length,
    present: rows.filter((r) => r.status === 'Present').length,
    absent: rows.filter((r) => r.status === 'Absent').length,
    leave: rows.filter((r) => r.status === 'Leave').length,
    notRecorded: rows.filter((r) => r.status === 'NotRecorded').length,
  };
}
