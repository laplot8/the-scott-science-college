import { z } from 'zod';
import { dateSchema } from '../registry/schema';
export const toolNames = [
  'getOwnProfile',
  'getOwnTimetable',
  'getOwnAttendance',
  'getOwnMarks',
  'getOwnFees',
  'getAssignedClasses',
  'getClassAttendanceSummary',
  'getSubjectPerformance',
  'getClerkPendingRequests',
  'getPrincipalOperationalSummary',
] as const;
export type ToolName = (typeof toolNames)[number];
export const queryInput = z
  .object({
    message: z.string().trim().min(1).max(600),
    language: z.enum(['en', 'ur', 'roman']).default('en'),
    tool: z.enum(toolNames).optional(),
    followUpTool: z.enum(toolNames).optional(),
    from: dateSchema.optional(),
    to: dateSchema.optional(),
    sectionId: z.uuid().optional(),
    subjectId: z.uuid().optional(),
  })
  .strict();
export type QueryInput = z.infer<typeof queryInput>;
export type Filters = { from: string; to: string; sectionId?: string; subjectId?: string };
export const sourceSchema = z
  .object({
    id: z.string().max(100),
    href: z
      .string()
      .regex(
        /^\/(registry|timetable|attendance|assessments|fees|dashboard)(\?[a-zA-Z0-9=&%_-]+)?$/,
      ),
    label: z.string().max(160),
  })
  .strict();
const scalar = z.union([z.string().max(500), z.number().finite(), z.boolean(), z.null()]);
export const answerSchema = z
  .object({
    status: z.enum(['Answer', 'Clarification', 'Refused', 'Unavailable']),
    adapter: z.literal('Local deterministic demo — not a real AI model'),
    text: z.string().max(1000),
    tool: z.enum(toolNames).nullable(),
    language: z.enum(['en', 'ur', 'roman']),
    filters: z
      .object({
        from: dateSchema,
        to: dateSchema,
        sectionId: z.uuid().optional(),
        subjectId: z.uuid().optional(),
      })
      .strict(),
    rows: z.array(z.record(z.string().max(60), scalar)).max(50),
    summary: z.record(z.string().max(60), scalar),
    sources: z.array(sourceSchema).max(50),
    truncated: z.boolean(),
    externalProcessing: z.literal(false),
    training: z.literal(false),
  })
  .strict();
export type Answer = z.infer<typeof answerSchema>;
export type ToolResult = Pick<Answer, 'rows' | 'summary' | 'sources' | 'truncated'>;
