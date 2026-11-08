import 'server-only';
import { database } from '../db';
import { actor, authorize } from '../identity/policy';
import { SCHOOL, type Action, type Context, type ScopeAssignment } from '../identity/types';
import { ownPerson } from '../academic';
import { AppError } from '../http';
import { schedule } from '../scheduling/service';
import { addDays } from '../scheduling/schema';
import { studentResults, assignmentContext } from '../assessments/service';
import type { Assessment, Publication } from '../assessments/schema';
import type {
  AttendanceSession,
  StudentAttendance,
  EmployeeAttendance,
} from '../attendance/schema';
import { feeData } from '../fees/service';
import { exact, pkr } from '../finance/money';
import { dashboardView } from '../dashboard/service';
import { toolNames, type ToolName, type Filters, type ToolResult } from './schema';
type Page = 'registry' | 'timetable' | 'attendance' | 'assessments' | 'fees' | 'dashboard';
const source = (page: Page, id: string, label: string) => ({
  id,
  href: `/${page}?record=${encodeURIComponent(id)}`,
  label: label.slice(0, 160),
});
type Row = ToolResult['rows'][number];
function result(
  rows: Row[],
  summary: ToolResult['summary'],
  sources: ToolResult['sources'],
): ToolResult {
  return {
    rows: rows.slice(0, 50),
    summary,
    sources: sources.slice(0, 50),
    truncated: rows.length > 50 || sources.length > 50,
  };
}
const resource = (ownerId: string) => ({ _id: ownerId, schoolId: SCHOOL, ownerId });
export async function availableTools(context: Context) {
  const a = await actor(context);
  if (a.needsMfa) throw new AppError('MFA_REQUIRED', 403);
  const grants = a.assignments.flatMap((r) => r.grants);
  const has = (action: Action) =>
    grants.some((g) => g.action === action && g.fields.includes('basic'));
  const wide = (action: Action) =>
    grants.some(
      (g) =>
        g.action === action && g.fields.includes('basic') && ['school', 'office'].includes(g.scope),
    );
  const allowed: Record<ToolName, boolean> = {
    getOwnProfile: has('profile.read'),
    getOwnTimetable: has('schedule.read'),
    getOwnAttendance: has('attendance.read'),
    getOwnMarks: has('assessment.read'),
    getOwnFees: has('fees.read'),
    getAssignedClasses: has('registry.roster'),
    getClassAttendanceSummary: has('attendance.take') || wide('attendance.monitor'),
    getSubjectPerformance: has('assessment.write') || wide('assessment.monitor'),
    getClerkPendingRequests: a.assignments.some((r) => r.roleId === 'Clerk') && wide('fees.read'),
    getPrincipalOperationalSummary: a.assignments.some(
      (r) =>
        r.roleId === 'Principal' &&
        r.grants.some(
          (g) =>
            (g.action === 'attendance.monitor' || g.action === 'assessment.monitor') &&
            g.scope === 'school' &&
            g.fields.includes('basic'),
        ),
    ),
  };
  return toolNames.filter((t) => allowed[t]);
}
export async function authoritySnapshot(context: Context) {
  const db = await database(),
    a = await actor(context, db);
  if (a.needsMfa) throw new AppError('MFA_REQUIRED', 403);
  const scopes = await db
    .collection<ScopeAssignment>('scopeAssignments')
    .find({ schoolId: SCHOOL, userId: a.user._id })
    .sort({ _id: 1 })
    .limit(2001)
    .toArray();
  const people = await db
    .collection('registryRecords')
    .find({ schoolId: SCHOOL, 'data.userId': a.user._id })
    .project({ _id: 1, version: 1, active: 1 })
    .sort({ _id: 1 })
    .limit(21)
    .toArray();
  if (scopes.length > 2000 || people.length > 20) throw new AppError('NARROW_FILTERS', 409);
  const enrollments = await db
    .collection('enrollments')
    .find({ schoolId: SCHOOL, studentId: { $in: people.map((p) => p._id) } })
    .sort({ _id: 1 })
    .limit(1001)
    .toArray();
  if (enrollments.length > 1000) throw new AppError('NARROW_FILTERS', 409);
  return {
    actor: a,
    fingerprint: JSON.stringify({
      assignments: a.assignments,
      version: a.user.authorizationVersion,
      scopes,
      people,
      enrollments,
    }),
  };
}
export async function guardTool(context: Context, tool: ToolName, q: Filters) {
  if (!(await availableTools(context)).includes(tool)) throw new AppError('FORBIDDEN', 403);
  const db = await database(),
    a = await actor(context, db);
  const actions: Partial<Record<ToolName, Action>> = {
    getOwnProfile: 'profile.read',
    getOwnTimetable: 'schedule.read',
    getOwnAttendance: 'attendance.read',
    getOwnMarks: 'assessment.read',
    getOwnFees: 'fees.read',
  };
  const action = actions[tool];
  if (action) await authorize(context, action, resource(a.user._id), { db });
  if (tool === 'getClassAttendanceSummary' || tool === 'getSubjectPerformance') {
    if (!q.sectionId || !q.subjectId)
      throw new AppError('CLASS_FILTERS_REQUIRED', 422, 'Choose an assigned section and subject.');
    const schoolAction: Action =
      tool === 'getClassAttendanceSummary' ? 'attendance.monitor' : 'assessment.monitor';
    const full = a.assignments.some((r) =>
      r.grants.some(
        (g) => g.action === schoolAction && g.scope === 'school' && g.fields.includes('basic'),
      ),
    );
    if (full) {
      await authorize(context, schoolAction, { _id: SCHOOL, schoolId: SCHOOL }, { db });
      return;
    }
    const scope = await db.collection<ScopeAssignment>('scopeAssignments').findOne({
      schoolId: SCHOOL,
      userId: a.user._id,
      sectionId: q.sectionId,
      subjectId: q.subjectId,
      revoked: false,
      validFrom: { $lte: q.from },
      validUntil: { $gt: q.to },
    });
    if (!scope) throw new AppError('FORBIDDEN', 403);
    for (const date of new Set([q.from, q.to])) {
      const c = await assignmentContext(db, scope._id, date);
      await authorize(
        context,
        tool === 'getClassAttendanceSummary' ? 'attendance.take' : 'assessment.write',
        c.resource,
        { db },
      );
    }
  }
}
export async function runReadTool(
  context: Context,
  tool: ToolName,
  q: Filters,
): Promise<ToolResult> {
  await guardTool(context, tool, q);
  const data = await readToolData(context, tool, q);
  await guardTool(context, tool, q);
  return data;
}
async function readToolData(context: Context, tool: ToolName, q: Filters): Promise<ToolResult> {
  const db = await database(),
    a = await actor(context, db),
    own = await ownPerson(db, context),
    ids = own.rows.map((p) => p._id),
    range = { $gte: q.from, $lte: q.to };
  if (tool === 'getOwnProfile')
    return result(
      own.rows.map((p) => ({ id: p._id, kind: p.data.kind, name: p.data.name, code: p.data.code })),
      {
        scope: 'Own profile only',
        profileState: own.rows.length ? 'Configured' : 'Not configured',
      },
      own.rows.map((p) => source('registry', p._id, 'Own synthetic profile')),
    );
  if (tool === 'getOwnTimetable') {
    const enrollment = await db
      .collection('enrollments')
      .find({
        schoolId: SCHOOL,
        studentId: { $in: ids },
        start: { $lte: q.to },
        end: { $gt: q.from },
      })
      .toArray();
    const rows: Row[] = [],
      sources: ToolResult['sources'] = [];
    for (let start = q.from; start <= q.to; start = addDays(start, 7)) {
      const week = await schedule(context, { start });
      for (const r of week.rows)
        if (
          r.date <= q.to &&
          (ids.includes(r.teacherId) ||
            enrollment.some(
              (e) => e.sectionId === r.sectionId && e.start <= r.date && e.end > r.date,
            ))
        ) {
          rows.push({
            id: r._id,
            date: r.date,
            section: r.sectionName,
            subject: r.subjectName,
            startMinute: r.startMinute,
            endMinute: r.endMinute,
          });
          sources.push(source('timetable', r._id, `${r.date} · ${r.subjectName}`));
        }
    }
    return result(
      rows,
      {
        scope: 'Own dated membership or teaching',
        recordedLessons: rows.length,
        staffShifts: 'Not configured',
      },
      sources,
    );
  }
  if (tool === 'getOwnAttendance' || tool === 'getClassAttendanceSummary') {
    const classMode = tool === 'getClassAttendanceSummary';
    const sessions = await db
      .collection<AttendanceSession>('attendanceSessions')
      .find({
        schoolId: SCHOOL,
        date: range,
        ...(classMode
          ? { sectionId: q.sectionId, subjectId: q.subjectId }
          : { 'roster.studentId': { $in: ids } }),
      })
      .limit(1001)
      .toArray();
    if (sessions.length > 1000) throw new AppError('NARROW_FILTERS', 409);
    const records = await db
      .collection<StudentAttendance>('studentAttendance')
      .find({
        schoolId: SCHOOL,
        sessionId: { $in: sessions.map((s) => s._id) },
        ...(!classMode ? { ownerId: a.user._id, studentId: { $in: ids } } : {}),
      })
      .limit(5001)
      .toArray();
    if (records.length > 5000) throw new AppError('NARROW_FILTERS', 409);
    const employee = classMode
      ? []
      : await db
          .collection<EmployeeAttendance>('employeeAttendance')
          .find({ schoolId: SCHOOL, ownerId: a.user._id, date: range })
          .limit(501)
          .toArray();
    if (employee.length > 500) throw new AppError('NARROW_FILTERS', 409);
    const statuses = [...records, ...employee];
    const summary: ToolResult['summary'] = {
      scope: classMode ? 'Explicitly authorized section AND subject' : 'Own records only',
      basis: 'Recorded statuses only; missing sessions are not absent',
      recordedRows: statuses.length,
    };
    for (const status of ['Present', 'Absent', 'Leave', 'NotRecorded'])
      summary[status] = statuses.filter((r) => r.status === status).length;
    const rows = classMode
      ? sessions.map((s) => ({
          id: s._id,
          date: s.date,
          state: s.state,
          recordedRows: records.filter((r) => r.sessionId === s._id).length,
        }))
      : [
          ...records.map((r) => ({
            id: r._id,
            date: sessions.find((s) => s._id === r.sessionId)!.date,
            status: r.status,
            version: r.version,
            verification: 'Period record',
          })),
          ...employee.map((r) => ({
            id: r._id,
            date: r.date,
            status: r.status,
            version: r.version,
            verification: r.state,
          })),
        ];
    return result(
      rows,
      summary,
      classMode
        ? sessions.map((s) => source('attendance', s._id, `Class attendance ${s.date}`))
        : statuses.map((r) => source('attendance', r._id, 'Own recorded attendance')),
    );
  }
  if (tool === 'getOwnMarks') {
    if (!own.rows.some((p) => p.data.kind === 'Student'))
      return result([], { profileState: 'Student profile not configured' }, []);
    const marks = await studentResults(context, { from: q.from, to: q.to });
    return result(
      marks.rows.map((r) => ({
        id: r.publicationId,
        date: r.date,
        subject: r.subjectName,
        status: r.status,
        scoreUnits: r.scoreUnits,
        maximumUnits: r.maximumUnits,
        grade: r.grade,
      })),
      { ...marks.summary, scope: 'Own current published sources; no draft marks' },
      marks.rows.map((r) => source('assessments', r.publicationId, `${r.date} · ${r.subjectName}`)),
    );
  }
  if (tool === 'getOwnFees') {
    const student = own.rows.find((p) => p.data.kind === 'Student');
    if (!student) return result([], { profileState: 'Student profile not configured' }, []);
    const ledger = await feeData(db, student._id),
      charges = ledger.charges.filter((c) => c.due && c.due >= q.from && c.due <= q.to);
    return result(
      charges.map((c) => ({
        id: c._id,
        due: c.due!,
        amount: pkr(c.amount),
        outstanding: pkr(c.outstanding),
        voided: c.voided,
      })),
      {
        scope: 'Own due-date charge cohort',
        chargeCount: charges.length,
        outstanding: pkr(exact(charges.reduce((n, c) => n + BigInt(c.outstanding), 0n))),
        accountState: charges.length
          ? 'Recorded charges'
          : 'No charges recorded; payment status unknown',
      },
      charges.map((c) => source('fees', c._id, `Own charge due ${c.due}`)),
    );
  }
  if (tool === 'getAssignedClasses') {
    const scopes = await db
      .collection<ScopeAssignment>('scopeAssignments')
      .find({
        schoolId: SCHOOL,
        userId: a.user._id,
        revoked: false,
        validFrom: { $lte: q.from },
        validUntil: { $gt: q.to },
      })
      .sort({ _id: 1 })
      .limit(501)
      .toArray();
    if (scopes.length > 500) throw new AppError('NARROW_FILTERS', 409);
    const rows: Row[] = [],
      sources: ToolResult['sources'] = [];
    for (const s of scopes) {
      try {
        const c = await assignmentContext(db, s._id, q.from);
        await authorize(
          context,
          'registry.roster',
          { ...c.resource, effectiveDate: q.from },
          { db },
        );
        rows.push({
          id: s._id,
          sectionId: s.sectionId,
          subjectId: s.subjectId,
          section: c.section.data.name,
          from: s.validFrom,
          untilExclusive: s.validUntil,
        });
        sources.push(source('registry', s._id, 'Effective assigned section and subject'));
      } catch (e) {
        if (!(e instanceof AppError && [403, 409].includes(e.status))) throw e;
      }
    }
    return result(
      rows,
      { scope: 'Current effective assigned section AND subject', assignmentCount: rows.length },
      sources,
    );
  }
  if (tool === 'getSubjectPerformance') {
    const full = a.assignments.some((r) =>
      r.grants.some((g) => g.action === 'assessment.monitor' && g.scope === 'school'),
    );
    const heads = await db
      .collection<Assessment>('assessments')
      .find({
        schoolId: SCHOOL,
        sectionId: q.sectionId,
        subjectId: q.subjectId,
        date: range,
        currentPublicationId: { $exists: true },
        ...(!full ? { teacherUserId: a.user._id } : {}),
      })
      .limit(1001)
      .toArray();
    if (heads.length > 1000) throw new AppError('NARROW_FILTERS', 409);
    const publications = await db
        .collection<Publication>('assessmentPublications')
        .find({ schoolId: SCHOOL, _id: { $in: heads.map((h) => h.currentPublicationId!) } })
        .toArray(),
      marks = publications.flatMap((p) => p.marks);
    const summary: ToolResult['summary'] = {
      scope: 'Authorized section AND subject; current immutable publications only',
      publishedAssessments: publications.length,
    };
    for (const status of ['Scored', 'Absent', 'Exempt', 'NotRecorded'])
      summary[status] = marks.filter((m) => m.status === status).length;
    return result(
      publications.map((p) => ({
        id: p._id,
        date: p.assessment.date,
        kind: p.assessment.kind,
        sourceVersion: p.number,
        recordedMarks: p.marks.filter((m) => m.status === 'Scored').length,
      })),
      summary,
      publications.map((p) => source('assessments', p._id, 'Authorized published subject source')),
    );
  }
  const role = tool === 'getClerkPendingRequests' ? 'Clerk' : 'Principal',
    view = await dashboardView(
      context,
      {
        role,
        from: q.from,
        to: q.to,
        ...(q.sectionId ? { sectionId: q.sectionId } : {}),
      },
      {
        includeCommunications: false,
        includeLearning: false,
        queueOnly: tool === 'getClerkPendingRequests',
      },
    );
  const cards =
    tool === 'getClerkPendingRequests'
      ? view.cards.filter((c) => /Pending|Submitted|PolicyPending/.test(c.label))
      : view.cards;
  return result(
    cards.map((c) => ({ metric: c.label, value: c.value, basis: c.basis })),
    {
      scope: `Explicitly granted ${role} summaries`,
      metrics: cards.length,
      basis:
        role === 'Principal'
          ? 'Authorized attendance, assessments and teaching allocations.'
          : 'Pending office requests in the authorized Clerk workspace.',
    },
    [
      {
        id: SCHOOL,
        href: `/dashboard?role=${role}&from=${q.from}&to=${q.to}`,
        label: `Authorized ${role} source overview`,
      },
    ],
  );
}
