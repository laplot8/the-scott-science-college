import { z } from 'zod';
import {
  codeSchema,
  nameSchema,
  dateSchema,
  reasonSchema,
  type Allocation,
} from '../registry/schema';
const id = z.uuid(),
  minute = z.number().int().min(0).max(1440);
const base = { code: codeSchema, name: nameSchema, source: z.literal('SyntheticLocal') };
export const settingKinds = [
  'Period',
  'Room',
  'SchoolDayCalendar',
  'TeacherEligibility',
  'TeacherDayAvailability',
] as const;
export const settingSchema = z.discriminatedUnion('kind', [
  z
    .object({
      ...base,
      kind: z.literal('Period'),
      yearId: id,
      startMinute: minute,
      endMinute: minute,
    })
    .strict(),
  z.object({ ...base, kind: z.literal('Room') }).strict(),
  z
    .object({
      ...base,
      kind: z.literal('SchoolDayCalendar'),
      yearId: id,
      date: dateSchema,
      status: z.enum(['TeachingDay', 'Holiday']),
    })
    .strict(),
  z
    .object({
      ...base,
      kind: z.literal('TeacherEligibility'),
      teacherId: id,
      subjectId: id,
      start: dateSchema,
      end: dateSchema,
      verified: z.boolean(),
    })
    .strict(),
  z
    .object({
      ...base,
      kind: z.literal('TeacherDayAvailability'),
      teacherId: id,
      date: dateSchema,
      startMinute: minute,
      endMinute: minute,
      status: z.enum(['Available', 'Unavailable', 'Absent']),
    })
    .strict(),
]);
export type SettingInput = z.infer<typeof settingSchema>;
export interface Setting {
  _id: string;
  schoolId: string;
  data: SettingInput;
  active: boolean;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}
export const lessonSchema = z
  .object({ slotId: id, assignmentId: id, date: dateSchema, periodId: id, roomId: id.optional() })
  .strict();
export type LessonSlot = z.infer<typeof lessonSchema>;
export const draftSchema = z
  .object({
    yearId: id,
    name: nameSchema,
    start: dateSchema,
    end: dateSchema,
    basedOn: id.optional(),
    slots: z.array(lessonSchema).max(100),
    reason: reasonSchema,
  })
  .strict();
export const editDraftSchema = z
  .object({
    expectedVersion: z.number().int().positive(),
    name: nameSchema,
    slots: z.array(lessonSchema).max(100),
    reason: reasonSchema,
  })
  .strict();
export const decisionSchema = z
  .object({ expectedVersion: z.number().int().positive(), reason: reasonSchema })
  .strict();
export interface Timetable {
  _id: string;
  schoolId: string;
  yearId: string;
  name: string;
  start: string;
  end: string;
  basedOn?: string;
  restoredFrom?: string;
  slots: LessonSlot[];
  state: 'Draft' | 'Published' | 'Superseded';
  version: number;
  createdAt: Date;
  publishedAt?: Date;
}
export interface TeachingAssignment extends Allocation {
  eligibilityId: string;
}
export interface Occurrence {
  _id: string;
  schoolId: string;
  versionId: string;
  slotId: string;
  yearId: string;
  assignmentId: string;
  teacherId: string;
  teacherUserId: string;
  sectionId: string;
  subjectId: string;
  periodId: string;
  roomId?: string;
  date: string;
  startMinute: number;
  endMinute: number;
  timezone: 'Asia/Karachi';
  teacherName: string;
  sectionName: string;
  subjectName: string;
  periodName: string;
  roomName?: string;
  eligibilityId: string;
  eligibilityVersion: number;
}
export const weekQuery = z
  .object({
    start: dateSchema,
    sectionId: id.optional(),
    teacherId: id.optional(),
    versionId: id.optional(),
  })
  .strict();
export function minutes(value: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw Error('INVALID_LOCAL_TIME');
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
}
export function clock(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
}
export function addDays(value: string, n: number) {
  dateSchema.parse(value);
  const d = new Date(`${value}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
