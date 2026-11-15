import { z } from 'zod';
import { dateSchema, nameSchema, reasonSchema } from '../registry/schema';
import { roleNames } from '../identity/types';
const id = z.uuid(),
  text = z
    .string()
    .trim()
    .min(10)
    .max(6000)
    .regex(/^Synthetic /, 'Use labelled Synthetic text in local demonstration.');
export const categories = ['General', 'Technical', 'Academic', 'Payroll'] as const;
export const states = ['Open', 'InProgress', 'Waiting', 'Resolved', 'Closed'] as const;
export const audienceInput = z
  .object({
    kind: z.enum(['School', 'Grade', 'Section', 'Subject', 'Individual']),
    referenceId: id.optional(),
    sectionId: id.optional(),
    assignmentId: id.optional(),
    roles: z.array(z.enum(roleNames)).min(1).max(5),
  })
  .strict()
  .superRefine((v, c) => {
    if (v.kind !== 'School' && !v.referenceId)
      c.addIssue({ code: 'custom', message: 'A verified audience reference is required.' });
    if (v.kind === 'School' && v.referenceId)
      c.addIssue({ code: 'custom', message: 'School audience has no client-selected reference.' });
    if (new Set(v.roles).size !== v.roles.length)
      c.addIssue({ code: 'custom', message: 'Duplicate audience role.' });
  });
export const noticeInput = z
  .object({
    title: nameSchema,
    body: text,
    start: dateSchema,
    end: dateSchema,
    audience: audienceInput,
    reason: reasonSchema,
  })
  .strict()
  .refine((v) => v.start < v.end, 'End date must follow start (end exclusive).');
export const noticeEdit = noticeInput.safeExtend({ version: z.int().positive() });
export const versionInput = z
  .object({ version: z.int().positive(), reason: reasonSchema })
  .strict();
export const noticeReview = versionInput
  .extend({ decision: z.enum(['Return', 'Publish']) })
  .strict();
export const ticketInput = z
  .object({ category: z.enum(categories), title: nameSchema, body: text })
  .strict();
export const replyInput = z
  .object({ version: z.int().positive(), text, visibility: z.enum(['Public', 'Internal']) })
  .strict();
export const triageInput = versionInput.extend({ assigneeId: id }).strict();
export const ticketTransition = versionInput.extend({ state: z.enum(states) }).strict();
export const bindingInput = z
  .object({
    category: z.enum(['Academic', 'Payroll']),
    userId: id,
    syntheticOnly: z.literal(true),
    reason: reasonSchema,
  })
  .strict();
export const fileInput = z.object({ version: z.int().positive() }).strict();
export interface Notice {
  _id: string;
  schoolId: string;
  version: number;
  title: string;
  body: string;
  start: string;
  end: string;
  audience: z.infer<typeof audienceInput>;
  state: 'Draft' | 'InReview' | 'Published' | 'Archived';
  authorId: string;
  createdAt: Date;
  updatedAt: Date;
  publishedAt?: Date;
  reviewerId?: string;
  recipientCount?: number;
}
export interface Recipient {
  _id: string;
  schoolId: string;
  noticeId: string;
  noticeVersion: number;
  userId: string;
}
export interface Ticket {
  _id: string;
  schoolId: string;
  version: number;
  reference: string;
  category: (typeof categories)[number];
  title: string;
  body: string;
  reporterId: string;
  assigneeIds: string[];
  state: (typeof states)[number];
  routing: 'NeedsTriage' | 'Assigned' | 'PolicyPending';
  createdAt: Date;
  updatedAt: Date;
}
export interface Message {
  _id: string;
  schoolId: string;
  ticketId: string;
  authorId: string;
  visibility: 'Public' | 'Internal';
  text: string;
  createdAt: Date;
}
export interface HandlerBinding {
  _id: string;
  schoolId: string;
  version: number;
  category: 'Academic' | 'Payroll';
  userId: string;
  active: boolean;
  syntheticOnly: true;
  createdAt: Date;
}
export interface CommFile {
  _id: string;
  schoolId: string;
  version: number;
  parentKind: 'Notice' | 'Ticket';
  parentId: string;
  visibility: 'Public' | 'Internal';
  ownerId: string;
  objectKey: string;
  digest: string;
  name: string;
  mime: string;
  bytes: number;
  attached: boolean;
  state: 'Quarantined' | 'Clean' | 'Rejected';
  scan: 'Pending' | 'Passed' | 'Rejected' | 'Unavailable';
  createdAt: Date;
}
export interface Notification {
  _id: string;
  schoolId: string;
  version: number;
  recipientId: string;
  sourceEventId: string;
  kind: 'Notice' | 'Ticket' | 'Replacement';
  resourceId: string;
  createdAt: Date;
  readAt?: Date;
}
export interface DeliveryJob {
  _id: string;
  id: string;
  schoolId: string;
  version: number;
  kind: 'notice-notify' | 'ticket-notify';
  resourceId: string;
  sourceVersion: number;
  recipients: string[];
  state: 'PendingInternal' | 'Deferred' | 'Completed' | 'Failed' | 'Cancelled';
  attempt: number;
  delivered: number;
  skipped: number;
  lastErrorCode?: string;
  createdAt: Date;
  completedAt?: Date;
  nextAttemptAt?: Date;
  external: { email: 'BlockedConfiguration'; whatsapp: 'BlockedConfiguration' };
}
export const transitions: Record<Ticket['state'], Ticket['state'][]> = {
  Open: ['InProgress'],
  InProgress: ['Waiting', 'Resolved'],
  Waiting: ['InProgress', 'Resolved'],
  Resolved: ['InProgress', 'Closed'],
  Closed: [],
};
