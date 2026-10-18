import { z } from '@/lib/validation/runtime';
import { phoneSchema } from '@/lib/validation';
export const privateText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine(
      (v) => !/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v),
      'Use plain text without HTML.',
    );
export const jobApplicationSchema = z
  .object({
    slug: z
      .string()
      .max(160)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    name: privateText(100).min(2),
    email: z
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
    phone: phoneSchema,
    summary: privateText(3000).min(20),
    message: privateText(2000).default(''),
    consent: z.literal(true),
    website: z.string().max(0).default(''),
  })
  .strict();
export type JobApplicationInput = z.infer<typeof jobApplicationSchema>;
export const ticketCategories = {
  'website-bug': 'Website Bug',
  'admission-inquiry': 'Admission Inquiry',
  'incorrect-information': 'Incorrect Website Information',
  'accessibility-issue': 'Accessibility Issue',
  'website-media-content': 'Website Media/Content',
  other: 'Other',
} as const;
export const ticketStatuses = [
  'received',
  'in_progress',
  'awaiting_information',
  'resolved',
  'closed',
] as const;
export type TicketStatus = (typeof ticketStatuses)[number];
export const ticketSchema = z
  .object({
    category: z.enum([
      'website-bug',
      'admission-inquiry',
      'incorrect-information',
      'accessibility-issue',
      'website-media-content',
      'other',
    ]),
    subject: privateText(160)
      .min(5)
      .refine((v) => !/[\r\n]/.test(v), 'Use a single-line subject.'),
    message: privateText(4000).min(20),
    name: privateText(100).default(''),
    email: z
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
    phone: z.union([z.literal(''), phoneSchema]).default(''),
    consent: z.literal(true),
    website: z.string().max(0).default(''),
  })
  .strict();
export const ticketUpdateSchema = z
  .object({
    reference: z.string().regex(/^TKT-[a-f0-9-]{36}$/),
    version: z.number().int().min(0),
    status: z.enum(ticketStatuses),
    assignedTo: z
      .string()
      .regex(/^[a-f0-9]{24}$/)
      .nullable(),
    internalNote: privateText(2000).default(''),
    publicReply: privateText(3000).default(''),
  })
  .strict();
export const ticketTransitions: Record<TicketStatus, readonly TicketStatus[]> = {
  received: ['in_progress', 'awaiting_information', 'closed'],
  in_progress: ['awaiting_information', 'resolved', 'closed'],
  awaiting_information: ['in_progress', 'resolved', 'closed'],
  resolved: ['in_progress', 'closed'],
  closed: ['in_progress'],
};
export type TicketEvent = {
  id: string;
  type: 'status' | 'public_reply' | 'internal_note' | 'assignment';
  at: string;
  body: string;
  status?: string;
};
export type PublicTicket = {
  reference: string;
  subject: string;
  category: string;
  status: string;
  events: TicketEvent[];
};
export type StaffTicket = Omit<PublicTicket, 'events'> & {
  version: number;
  assignedTo: string | null;
  name: string;
  email: string;
  phone: string;
  message: string;
  hasScreenshot: boolean;
  events: (TicketEvent & { actorId?: string; assignedTo?: string | null })[];
};
