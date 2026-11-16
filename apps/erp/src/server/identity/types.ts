import type { mongo } from 'mongoose';
export const SCHOOL = 'scott-local-demo';
export const roleNames = ['Student', 'Teacher', 'Clerk', 'Principal', 'Staff'] as const;
export type RoleName = (typeof roleNames)[number];
export type Scope = 'own' | 'assigned' | 'office' | 'school';
export const actions = [
  'report.generate',
  'report.release',
  'payroll.office',
  'payroll.prepare',
  'payroll.review',
  'replacement.read',
  'replacement.claim',
  'replacement.manage',
  'replacement.verify',
  'expense.read',
  'expense.prepare',
  'expense.review',
  'finance.summary',
  'fees.read',
  'fees.status.read',
  'notice.read',
  'notice.write',
  'notice.manage',
  'notice.review',
  'notification.manage',
  'ticket.read',
  'ticket.create',
  'ticket.reply',
  'ticket.triage',
  'ticket.handle',
  'ticket.configure',
  'communication.dispatch',
  'assessment.read',
  'assessment.write',
  'assessment.review',
  'assessment.monitor',
  'assessment.policy',
  'learning.read',
  'learning.write',
  'learning.submit',
  'learning.review',
  'learning.monitor',
  'learning.policy',
  'attendance.read',
  'attendance.take',
  'attendance.monitor',
  'attendance.correct.request',
  'attendance.correct.review',
  'attendance.employee.record',
  'attendance.employee.verify',
  'attendance.policy',
  'leave.request',
  'leave.review',
  'schedule.read',
  'schedule.manage',
  'schedule.publish',
  'schedule.availability',
  'registry.manage',
  'registry.read',
  'registry.roster',
  'registry.guardian',
  'profile.read',
  'resource.read',
  'report.read',
  'identity.manage',
  'roles.manage',
  'finance.prepare',
  'finance.approve',
  'payroll.read',
  'guardian.read',
  'support.read',
] as const;
export type Action = (typeof actions)[number];
export type Classification = 'basic' | 'payroll' | 'guardian' | 'support';
export interface Grant {
  action: Action;
  scope: Scope;
  fields: Classification[];
}
export interface User {
  _id: string;
  schoolId: string;
  email: string;
  displayName: string;
  passwordHash: string;
  enabled: boolean;
  credentialVersion: number;
  authorizationVersion: number;
  fence: number;
  createdAt: Date;
  failedLogins: number;
  lockedUntil?: Date;
  mfaEncrypted?: string;
  mfaCounter?: number;
  recoveryHashes?: string[];
  mustChangePassword?: boolean;
  lastPasswordChange?: Date;
}
export interface RoleDefinition {
  _id: RoleName;
  enabled: boolean;
  grants: Grant[];
  version: number;
}
export interface RoleAssignment {
  _id: string;
  schoolId: string;
  userId: string;
  roleId: RoleName;
  grants: Grant[];
  enabled: boolean;
  validFrom: Date;
  validUntil: Date;
}
export interface Session {
  _id: string;
  schoolId: string;
  userId: string;
  credentialVersion: number;
  authorizationVersion: number;
  createdAt: Date;
  expiresAt: Date;
  idleExpiresAt: Date;
  mfaVerifiedAt?: Date;
  pendingMfa?: string;
  pendingMfaExpiresAt?: Date;
}
export interface Context {
  tokenHash: string;
}
export interface Actor {
  user: User;
  session: Session;
  assignments: RoleAssignment[];
  privileged: boolean;
  needsMfa: boolean;
}
export interface Resource {
  _id: string;
  schoolId: string;
  ownerId?: string;
  sectionId?: string;
  subjectId?: string;
  effectiveDate?: string;
  classification?: Classification;
  proposerId?: string;
  participants?: string[];
  kind?: 'file' | 'report';
  objectKey?: string;
  label?: string;
}
export interface ScopeAssignment {
  _id: string;
  schoolId: string;
  userId: string;
  sectionId: string;
  subjectId: string;
  validFrom: string;
  validUntil: string;
  revoked: boolean;
}
export type Tx = mongo.ClientSession | undefined;
