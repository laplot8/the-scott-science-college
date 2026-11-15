import { z } from 'zod';
const idSchema = z.uuid();
export const kinds = ['Diary', 'Assignment', 'Material'] as const;
const reason = z.string().trim().min(8).max(300);
export const itemInput = z
  .object({
    occurrenceId: idSchema,
    kind: z.enum(kinds),
    title: z.string().trim().min(4).max(160),
    body: z.string().trim().min(8).max(6000),
    publishAt: z.iso.datetime({ offset: true }),
    dueAt: z.iso.datetime({ offset: true }).optional(),
    reason,
  })
  .strict()
  .superRefine((v, c) => {
    if (v.kind === 'Assignment' && (!v.dueAt || new Date(v.dueAt) <= new Date(v.publishAt)))
      c.addIssue({ code: 'custom', message: 'Assignments require a deadline after publication.' });
    if (v.kind !== 'Assignment' && v.dueAt)
      c.addIssue({ code: 'custom', message: 'Only assignments have deadlines.' });
  });
export const editInput = z
  .object({
    version: z.int().positive(),
    title: z.string().trim().min(4).max(160),
    body: z.string().trim().min(8).max(6000),
    publishAt: z.iso.datetime({ offset: true }).optional(),
    dueAt: z.iso.datetime({ offset: true }).optional(),
    reason,
  })
  .strict();
export const transitionInput = z
  .object({
    version: z.int().positive(),
    transition: z.enum(['Publish', 'Revise', 'Archive']),
    reason,
  })
  .strict();
export const submissionInput = z
  .object({ itemId: idSchema, text: z.string().trim().min(8).max(6000) })
  .strict();
export const submissionEdit = z
  .object({ version: z.int().positive(), text: z.string().trim().min(8).max(6000) })
  .strict();
export const submitInput = z
  .object({ version: z.int().positive(), confirm: z.literal(true) })
  .strict();
export const feedbackInput = z
  .object({ version: z.int().positive(), feedback: z.string().trim().min(8).max(3000) })
  .strict();
export const fileActionInput = z.object({ version: z.int().positive() }).strict();
export const policyInput = z
  .object({
    version: z.int().positive(),
    editDays: z.int().min(0).max(30),
    lateMode: z.enum(['Allow', 'Reject']),
    reason,
  })
  .strict();
export interface LearningPolicy {
  _id: string;
  schoolId: string;
  active: boolean;
  version: number;
  syntheticOnly: boolean;
  editDays: number;
  lateMode: 'Allow' | 'Reject';
}
export interface Item {
  _id: string;
  schoolId: string;
  version: number;
  kind: (typeof kinds)[number];
  occurrenceId: string;
  teacherUserId: string;
  assignmentId: string;
  offeringId: string;
  yearId: string;
  sectionId: string;
  subjectId: string;
  date: string;
  title: string;
  body: string;
  publishAt: Date;
  dueAt?: Date;
  state: 'Draft' | 'Published' | 'Archived';
  createdAt: Date;
  updatedAt: Date;
}
export interface Submission {
  _id: string;
  schoolId: string;
  version: number;
  itemId: string;
  studentId: string;
  ownerId: string;
  studentCode: string;
  text: string;
  state: 'Draft' | 'Submitted' | 'Reviewed';
  attempt: number;
  submittedAt?: Date;
  firstSubmittedAt?: Date;
  late?: boolean;
  policyId?: string;
  policyVersion?: number;
  feedback?: string;
  reviewedAt?: Date;
  reviewedBy?: string;
  updatedAt: Date;
}
export interface LearningFile {
  _id: string;
  schoolId: string;
  version: number;
  parentId: string;
  parentKind: 'Item' | 'Submission';
  ownerId: string;
  name: string;
  mime: string;
  bytes: number;
  digest: string;
  objectKey: string;
  attached: boolean;
  state: 'Quarantined' | 'Clean' | 'Rejected';
  scan: 'Pending' | 'Passed' | 'Rejected' | 'Unavailable';
  createdAt: Date;
}
