import { z } from 'zod';
import { dateSchema } from '../registry/schema';
import { addDays } from '../scheduling/schema';
export const academicReportKinds = ['StudentPTM', 'ClassSummary', 'CombinedPDF', 'ZIP'] as const;
export const reportRequest = z
  .object({
    kind: z.enum(academicReportKinds),
    sectionId: z.uuid(),
    subjectId: z.uuid().optional(),
    studentId: z.uuid().optional(),
    from: dateSchema,
    to: dateSchema,
    language: z.enum(['en', 'bilingual']).default('bilingual'),
  })
  .strict()
  .superRefine((v, c) => {
    if (v.to < v.from || v.to > addDays(v.from, 30))
      c.addIssue({ code: 'custom', message: 'Choose at most31 inclusive local dates.' });
    if (v.kind === 'StudentPTM' && !v.studentId)
      c.addIssue({
        code: 'custom',
        message: 'An authorized student ID is required for an individual report.',
      });
    if (v.kind !== 'StudentPTM' && v.studentId)
      c.addIssue({
        code: 'custom',
        message: 'Class reports use their complete eligible scoped roster.',
      });
  });
export type ReportRequest = z.infer<typeof reportRequest>;
export interface ReportPolicy {
  _id: string;
  schoolId: string;
  version: number;
  syntheticOnly: true;
  approval: 'SyntheticDemoOnly';
  artifactMinutes: number;
  maxStudents: number;
  maxAttempts: number;
  studentReleaseEnabled: boolean;
}
export type ReportState = 'Pending' | 'Running' | 'Completed' | 'Failed' | 'Expired';
export interface ReportJob {
  _id: string;
  schoolId: string;
  ownerId: string;
  tokenHash: string;
  query: ReportRequest;
  purpose?: 'Academic';
  snapshotId: string;
  snapshotHash: string;
  sectionLabel: string;
  subjectLabel: string;
  dedupKey: string;
  state: ReportState;
  version: number;
  createdAt: Date;
  expiresAt: Date;
  attempt: number;
  total: number;
  progress: number;
  artifactIds: string[];
  failures: { studentId?: string; code: string }[];
  leaseId?: string;
  leaseUntil?: Date;
  releasedBy?: string;
  releasedAt?: Date;
  cleanedAt?: Date;
}
export interface StudentReport {
  id: string;
  name: string;
  code: string;
  attendance: { date: string; subject: string; status: string; sourceId: string | null }[];
  marks: {
    date: string;
    subject: string;
    kind: string;
    title: string;
    status: string;
    score: string | null;
    maximum: string;
    grade: string | null;
    remark: string;
    publicationId: string;
    publicationVersion: number;
  }[];
  assignments: {
    date: string;
    title: string;
    subject: string;
    status: string;
    feedback: string;
    sourceId: string;
  }[];
}
export interface ReportData {
  schemaVersion: 1;
  schoolId: string;
  query: ReportRequest;
  academicYear: string;
  section: string;
  subject: string;
  students: StudentReport[];
  sourceVersions: (string | number)[][];
  syntheticOnly: true;
}
export interface ReportSnapshot {
  _id: string;
  schoolId: string;
  ownerId: string;
  hash: string;
  encrypted: string;
  createdAt: Date;
}
export interface ReportArtifact {
  _id: string;
  schoolId: string;
  jobId: string;
  attempt: number;
  kind: 'StudentPDF' | 'ClassSummary' | 'CombinedPDF' | 'ZIP';
  purpose?: 'Academic';
  studentId?: string;
  objectKey: string;
  hash: string;
  bytes: number;
  createdAt: Date;
  expiresAt: Date;
}
export interface DownloadGrant {
  _id: string;
  schoolId: string;
  actorId: string;
  tokenHash: string;
  artifactId: string;
  hash: string;
  expiresAt: Date;
  consumedAt?: Date;
}
