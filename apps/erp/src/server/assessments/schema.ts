import { z } from 'zod';
import { dateSchema, nameSchema, reasonSchema } from '../registry/schema';
const id = z.uuid();
export const pointsSchema = z
  .string()
  .regex(/^(0|[1-9]\d{0,4})(\.\d{1,2})?$/, 'Use non-negative points with up to two decimal places.')
  .transform((s) => {
    const [a, b = ''] = s.split('.');
    return Number(a) * 100 + Number(b.padEnd(2, '0'));
  })
  .refine((n) => n <= 1000000, 'Maximum points is10000.');
export const statuses = ['NotRecorded', 'Scored', 'Absent', 'Exempt'] as const;
export const markInput = z
  .object({
    studentId: id,
    status: z.enum(statuses),
    score: pointsSchema.optional(),
    remark: z.string().trim().max(300).default(''),
  })
  .strict()
  .superRefine((v, c) => {
    if (
      (v.status === 'Scored' && v.score === undefined) ||
      (v.status !== 'Scored' && v.score !== undefined)
    )
      c.addIssue({
        code: 'custom',
        message: 'Scored requires points; other states must omit score.',
      });
  });
export const assessmentInput = z
  .object({
    assignmentId: id,
    termId: id,
    date: dateSchema,
    kind: z.enum(['Test', 'Exam']),
    title: nameSchema,
    maximum: pointsSchema.refine((n) => n > 0),
    schemeId: id.optional(),
    reason: reasonSchema,
  })
  .strict();
export const saveInput = z
  .object({
    version: z.int().positive(),
    marks: z.array(markInput).min(1).max(200),
    reason: reasonSchema,
  })
  .strict();
export const decisionInput = z
  .object({ version: z.int().positive(), reason: reasonSchema })
  .strict();
export const reviewInput = decisionInput
  .extend({ decision: z.enum(['Return', 'Publish']) })
  .strict();
export const schemeInput = z
  .object({
    name: nameSchema,
    syntheticOnly: z.literal(true),
    bands: z
      .array(
        z
          .object({
            label: z.string().regex(/^[A-Z][A-Z0-9+ -]{0,15}$/),
            minimumBasisPoints: z.int().min(0).max(10000),
          })
          .strict(),
      )
      .min(2)
      .max(12),
    reason: reasonSchema,
  })
  .strict()
  .superRefine((v, c) => {
    if (
      v.bands.at(-1)?.minimumBasisPoints !== 0 ||
      v.bands.some((b, i) => i > 0 && b.minimumBasisPoints >= v.bands[i - 1].minimumBasisPoints) ||
      new Set(v.bands.map((b) => b.label)).size !== v.bands.length
    )
      c.addIssue({
        code: 'custom',
        message: 'Bands must have unique labels, descending thresholds and a final zero threshold.',
      });
  });
export const policyInput = z
  .object({
    version: z.int().positive(),
    editDays: z.int().min(0).max(60),
    correctionDays: z.int().min(0).max(180),
    allowNotRecorded: z.boolean(),
    reason: reasonSchema,
  })
  .strict();
export interface GradeScheme {
  _id: string;
  schoolId: string;
  version: number;
  name: string;
  syntheticOnly: true;
  rounding: 'HalfUpToBasisPoint';
  bands: z.infer<typeof schemeInput>['bands'];
  createdAt: Date;
  createdBy: string;
}
export interface AssessmentPolicy {
  _id: string;
  schoolId: string;
  version: number;
  active: boolean;
  syntheticOnly: true;
  editDays: number;
  correctionDays: number;
  allowNotRecorded: boolean;
  reviewerRole: 'Principal';
  independentReview: true;
}
export interface Assessment {
  _id: string;
  schoolId: string;
  version: number;
  workRevision: number;
  yearId: string;
  termId: string;
  assignmentId: string;
  offeringId: string;
  sectionId: string;
  subjectId: string;
  subjectName: string;
  sectionName: string;
  termName: string;
  teacherUserId: string;
  teacherId: string;
  date: string;
  kind: 'Test' | 'Exam';
  title: string;
  maximumUnits: number;
  schemeId?: string;
  rosterHash: string;
  state: 'Draft' | 'InReview' | 'Published' | 'Corrected';
  currentPublicationId?: string;
  correction: boolean;
  createdAt: Date;
  updatedAt: Date;
  updatedBy: string;
  submittedBy?: string;
  submittedAt?: Date;
}
export interface Mark {
  _id: string;
  schoolId: string;
  assessmentId: string;
  revision: number;
  studentId: string;
  ownerId?: string;
  code: string;
  name: string;
  status: (typeof statuses)[number];
  scoreUnits?: number;
  remark: string;
  enteredBy?: string;
  enteredAt?: Date;
  version: number;
}
export interface Publication {
  _id: string;
  schoolId: string;
  assessmentId: string;
  number: number;
  assessment: Assessment;
  marks: Mark[];
  scheme?: GradeScheme;
  policy: AssessmentPolicy;
  sourceHash: string;
  reviewerId: string;
  publishedAt: Date;
  supersedes?: string;
}
export function points(n: number) {
  return `${Math.floor(n / 100)}.${String(n % 100).padStart(2, '0')}`;
}
export function grade(scoreUnits: number, maximumUnits: number, scheme?: GradeScheme) {
  if (!scheme) return { percentageBasisPoints: null, grade: null };
  if (
    !Number.isSafeInteger(scoreUnits) ||
    !Number.isSafeInteger(maximumUnits) ||
    scoreUnits < 0 ||
    scoreUnits > maximumUnits ||
    maximumUnits <= 0
  )
    throw new Error('INVALID_SOURCE_POINTS');
  const percentageBasisPoints = Math.floor(
    (scoreUnits * 10000 + Math.floor(maximumUnits / 2)) / maximumUnits,
  );
  return {
    percentageBasisPoints,
    grade: scheme.bands.find((b) => percentageBasisPoints >= b.minimumBasisPoints)?.label ?? null,
  };
}
