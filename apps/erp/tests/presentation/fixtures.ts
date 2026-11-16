// Synthetic component-only data. Never seed a database or use these objects as authority.
import type { sessionView } from '@/server/identity/auth';
import type { dashboardView } from '@/server/dashboard/service';
import type { Action, RoleName } from '@/server/identity/types';
export const reviewRoles: RoleName[] = ['Principal', 'Teacher', 'Student', 'Clerk', 'Staff'];
const grants: Record<RoleName, Action[]> = {
  Principal: [
    'registry.manage',
    'schedule.read',
    'attendance.read',
    'learning.monitor',
    'assessment.monitor',
    'notice.read',
    'fees.read',
    'payroll.office',
    'report.read',
    'notification.manage',
    'identity.manage',
  ],
  Teacher: [
    'profile.read',
    'schedule.read',
    'attendance.read',
    'learning.read',
    'assessment.read',
    'notice.read',
    'payroll.read',
  ],
  Student: [
    'profile.read',
    'schedule.read',
    'attendance.read',
    'learning.read',
    'assessment.read',
    'notice.read',
    'fees.read',
  ],
  Clerk: [
    'registry.manage',
    'schedule.read',
    'attendance.read',
    'notice.read',
    'fees.read',
    'payroll.office',
  ],
  Staff: ['profile.read', 'attendance.read', 'notice.read', 'payroll.read'],
};
export function syntheticAccount(role: RoleName): Awaited<ReturnType<typeof sessionView>> {
  return {
    id: 'component-review-only',
    email: 'component@example.invalid',
    displayName: 'Synthetic Morgan Example',
    roles: [role],
    privileged: role === 'Principal' || role === 'Clerk',
    needsMfa: false,
    mfaEnabled: true,
    mustChangePassword: false,
    expiresAt: new Date(Date.now() + 3600000).toISOString(),
    csrf: 'SYNTHETIC_COMPONENT_ONLY_NOT_A_CREDENTIAL',
    actions: [...grants[role]],
  };
}
export function syntheticOverview(role: RoleName): Awaited<ReturnType<typeof dashboardView>> {
  return {
    role,
    roles: [role],
    from: '2026-10-28',
    to: '2026-10-28',
    sectionId: '',
    search: '',
    page: 1,
    total: 2,
    hasNext: false,
    timezone: 'Asia/Karachi',
    syntheticOnly: true,
    cards: [
      {
        label: 'Visible learning items',
        value: '12',
        href: '/learning',
        basis: 'Synthetic component values; selected local dates',
      },
      {
        label: 'Visible notices',
        value: '3',
        href: '/communications',
        basis: 'Synthetic component values; authorized source list',
      },
      {
        label: 'Attendance records needing review',
        value: '2',
        href: '/attendance',
        basis: 'Synthetic component values; selected local dates',
      },
    ],
    journeys: [
      {
        label: 'Timetable and allocations',
        href: '/timetable',
        action: 'schedule.read',
        roles: [role],
      },
    ],
    exceptions: [
      { id: 'SYNTHETIC-REVIEW-001', label: 'Synthetic attendance review', href: '/attendance' },
      { id: 'SYNTHETIC-REVIEW-002', label: 'Synthetic learning review', href: '/learning' },
    ],
  };
}
