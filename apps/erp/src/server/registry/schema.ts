import { z } from 'zod';
export const dateSchema = z
  .string()
  .regex(/^20\d\d-\d\d-\d\d$/)
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }, 'Use a valid local calendar date (YYYY-MM-DD).');
export const codeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^DEMO-[A-Z0-9-]{1,32}$/, 'Use a synthetic DEMO- identifier.');
export const nameSchema = z
  .string()
  .trim()
  .min(10)
  .max(100)
  .regex(/^Synthetic /, 'Use a labelled Synthetic name for local demonstration.');
export const reasonSchema = z.string().trim().min(5).max(300);
const id = z.uuid();
const base = { code: codeSchema, name: nameSchema, source: z.literal('SyntheticLocal') };
export const kinds = [
  'AcademicYear',
  'Term',
  'Program',
  'Grade',
  'GradeSection',
  'Subject',
  'ClassSubjectOffering',
  'Student',
  'Teacher',
  'Staff',
] as const;
export const registrySchema = z.discriminatedUnion('kind', [
  z
    .object({
      ...base,
      kind: z.literal('AcademicYear'),
      start: dateSchema,
      end: dateSchema,
      state: z.enum(['Draft', 'Active', 'Closed']),
    })
    .strict(),
  z
    .object({ ...base, kind: z.literal('Term'), yearId: id, start: dateSchema, end: dateSchema })
    .strict(),
  z.object({ ...base, kind: z.literal('Program') }).strict(),
  z.object({ ...base, kind: z.literal('Grade'), programId: id }).strict(),
  z.object({ ...base, kind: z.literal('GradeSection'), yearId: id, gradeId: id }).strict(),
  z.object({ ...base, kind: z.literal('Subject') }).strict(),
  z
    .object({
      ...base,
      kind: z.literal('ClassSubjectOffering'),
      sectionId: id,
      subjectId: id,
      start: dateSchema,
      end: dateSchema,
    })
    .strict(),
  z.object({ ...base, kind: z.literal('Student'), userId: id.optional() }).strict(),
  z
    .object({
      ...base,
      kind: z.literal('Teacher'),
      userId: id,
      eligibleSubjectIds: z.array(id).max(30),
      eligibilityVerified: z.boolean(),
    })
    .strict(),
  z
    .object({
      ...base,
      kind: z.literal('Staff'),
      userId: id.optional(),
      jobTitle: z.string().trim().min(2).max(80),
    })
    .strict(),
]);
export type RegistryInput = z.infer<typeof registrySchema>;
export type Kind = (typeof kinds)[number];
export interface RegistryRecord {
  _id: string;
  schoolId: string;
  data: RegistryInput;
  active: boolean;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}
export interface Enrollment {
  _id: string;
  schoolId: string;
  studentId: string;
  yearId: string;
  sectionId: string;
  start: string;
  end: string;
  state: 'Active' | 'Transferred' | 'Withdrawn' | 'Completed';
  version: number;
  source: 'SyntheticLocal';
  createdAt: Date;
}
export interface Revision {
  _id: string;
  schoolId: string;
  resourceId: string;
  actorId: string;
  at: Date;
  reason: string;
  before: unknown;
  after: unknown;
}
export const createSchema = z.object({ data: registrySchema, reason: reasonSchema }).strict();
export const updateSchema = z
  .object({
    data: registrySchema,
    active: z.boolean(),
    expectedVersion: z.number().int().positive(),
    reason: reasonSchema,
  })
  .strict();
export const enrollmentSchema = z
  .object({
    studentId: id,
    sectionId: id,
    start: dateSchema,
    end: dateSchema,
    reason: reasonSchema,
  })
  .strict();
export const transitionSchema = z
  .object({
    expectedVersion: z.number().int().positive(),
    date: dateSchema,
    state: z.enum(['Transferred', 'Withdrawn', 'Completed']),
    sectionId: id.optional(),
    reason: reasonSchema,
  })
  .strict();
export const guardianSchema = z
  .object({
    studentId: id,
    name: nameSchema,
    contact: z
      .string()
      .trim()
      .max(180)
      .refine(
        (v) => /^DEMO-CONTACT-[A-Z0-9-]+$/.test(v) || /^[^@\s]+@[^@\s]+\.(test|invalid)$/.test(v),
        'Synthetic contact only.',
      ),
    consentStatus: z.enum(['Unknown', 'Pending', 'Granted', 'Refused', 'Withdrawn']),
    consentScopes: z.array(z.enum(['Emergency', 'AcademicUpdates'])).max(2),
    reason: reasonSchema,
  })
  .strict();
export const guardianUpdateSchema = guardianSchema.extend({
  expectedVersion: z.number().int().positive(),
});
export interface Guardian {
  _id: string;
  schoolId: string;
  studentId: string;
  encryptedContact: string;
  consentStatus: z.infer<typeof guardianSchema>['consentStatus'];
  consentScopes: string[];
  version: number;
  updatedAt: Date;
}
export interface Allocation {
  _id: string;
  schoolId: string;
  userId: string;
  teacherId: string;
  offeringId: string;
  sectionId: string;
  subjectId: string;
  validFrom: string;
  validUntil: string;
  revoked: boolean;
  version: number;
}
export const allocationSchema = z
  .object({
    teacherId: id,
    offeringId: id,
    start: dateSchema,
    end: dateSchema,
    reason: reasonSchema,
  })
  .strict();
export const querySchema = z
  .object({
    kind: z.enum(kinds),
    q: z.string().trim().max(80).default(''),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    active: z.enum(['true', 'false', 'all']).default('true'),
  })
  .strict();
export function overlaps(a: string, b: string, c: string, d: string) {
  return a < d && c < b;
}
export function contains(start: string, end: string, date: string) {
  return start <= date && date < end;
}
