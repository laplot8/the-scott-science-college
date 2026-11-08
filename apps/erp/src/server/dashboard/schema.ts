import { z } from 'zod';
import { dateSchema } from '../registry/schema';
import { roleNames, type Action, type RoleName } from '../identity/types';
export const dashboardQuery = z
  .object({
    role: z.enum(roleNames).optional(),
    from: dateSchema.optional(),
    to: dateSchema.optional(),
    sectionId: z.uuid().optional(),
    search: z.string().trim().max(80).default(''),
    page: z.coerce.number().int().min(1).max(10000).default(1),
  })
  .strict();
export const dashboardAdministrativeQuery = dashboardQuery.pick({ from: true, to: true });
export const journeys: { label: string; href: string; action: Action; roles: RoleName[] }[] = [
  {
    label: 'Profile and class roster',
    href: '/registry',
    action: 'profile.read',
    roles: ['Student', 'Teacher', 'Staff'],
  },
  {
    label: 'Registry and enrollment',
    href: '/registry',
    action: 'registry.manage',
    roles: ['Clerk', 'Principal'],
  },
  {
    label: 'Timetable and allocations',
    href: '/timetable',
    action: 'schedule.read',
    roles: ['Student', 'Teacher', 'Clerk', 'Principal', 'Staff'],
  },
  {
    label: 'Attendance and leave',
    href: '/attendance',
    action: 'attendance.read',
    roles: [...roleNames],
  },
  {
    label: 'Diary, homework and submissions',
    href: '/learning',
    action: 'learning.read',
    roles: ['Student', 'Teacher'],
  },
  {
    label: 'Academic learning oversight',
    href: '/learning',
    action: 'learning.monitor',
    roles: ['Principal'],
  },
  {
    label: 'Marks and published results',
    href: '/assessments',
    action: 'assessment.read',
    roles: ['Student', 'Teacher', 'Principal'],
  },
  {
    label: 'Fee accounts and receipts',
    href: '/fees',
    action: 'fees.read',
    roles: ['Student', 'Clerk', 'Principal'],
  },
  {
    label: 'Salary and replacement lectures',
    href: '/payroll',
    action: 'payroll.read',
    roles: ['Teacher', 'Staff'],
  },
  {
    label: 'Payroll, approvals and expenses',
    href: '/payroll',
    action: 'payroll.office',
    roles: ['Clerk', 'Principal'],
  },
  {
    label: 'Notices, notifications and help',
    href: '/communications',
    action: 'notice.read',
    roles: [...roleNames],
  },
];
