import 'server-only';
import { z } from 'zod';
import { database } from '../db';
import { actor, authorize } from '../identity/policy';
import { SCHOOL, type Context, type Action } from '../identity/types';
import { dateSchema } from '../registry/schema';
import { reference } from '../registry/store';
import { addDays } from '../scheduling/schema';
import { AppError } from '../http';
import { audit } from '../platform';
import { financialSummary } from '../payroll/expenses';
import { pkr } from '../finance/money';
import type { AttendanceSession, StudentAttendance } from '../attendance/schema';
import type { Assessment, Publication } from '../assessments/schema';
export async function reportAnalytics(context: Context, raw: unknown) {
  const q = z
      .object({ from: dateSchema, to: dateSchema, sectionId: z.uuid().optional() })
      .strict()
      .refine((v) => v.to >= v.from && v.to <= addDays(v.from, 30), 'Choose at most31 local dates.')
      .parse(raw),
    db = await database(),
    a = await actor(context);
  if (!a.assignments.some((r) => r.roleId === 'Principal') || a.needsMfa)
    throw new AppError('FORBIDDEN', 403);
  if (q.sectionId) await reference(db, q.sectionId, 'GradeSection');
  const wide = (action: Action) =>
      a.assignments.some((r) =>
        r.grants.some(
          (g) => g.action === action && g.scope === 'school' && g.fields.includes('basic'),
        ),
      ),
    guard = (action: Action) =>
      authorize(context, action, { _id: SCHOOL, schoolId: SCHOOL }, { db });
  const dates = { $gte: q.from, $lte: q.to },
    section = q.sectionId ? { sectionId: q.sectionId } : {};
  if (!(['attendance.monitor', 'assessment.monitor', 'finance.summary'] as Action[]).some(wide))
    throw new AppError('FORBIDDEN', 403);
  const trends: {
    date: string;
    recordedRows: number;
    present: number;
    absent: number;
    approvedLeave: number;
    notRecorded: number;
    unconfirmedSessions: number;
  }[] = [];
  if (wide('attendance.monitor')) {
    await guard('attendance.monitor');
    const sessions = await db
      .collection<AttendanceSession>('attendanceSessions')
      .find({ schoolId: SCHOOL, date: dates, ...section })
      .sort({ date: 1, _id: 1 })
      .limit(1001)
      .toArray();
    if (sessions.length > 1000) throw new AppError('NARROW_FILTERS', 413);
    const counts = await db
      .collection<StudentAttendance>('studentAttendance')
      .aggregate<{ _id: { sessionId: string; status: string }; count: number }>([
        { $match: { schoolId: SCHOOL, sessionId: { $in: sessions.map((s) => s._id) } } },
        { $group: { _id: { sessionId: '$sessionId', status: '$status' }, count: { $sum: 1 } } },
      ])
      .toArray();
    for (const date of [...new Set(sessions.map((s) => s.date))]) {
      const group = sessions.filter((s) => s.date === date),
        rows = counts.filter((c) => group.some((s) => s._id === c._id.sessionId)),
        count = (status: string) =>
          rows.filter((r) => r._id.status === status).reduce((n, r) => n + r.count, 0);
      trends.push({
        date,
        recordedRows: rows.reduce((n, r) => n + r.count, 0),
        present: count('Present'),
        absent: count('Absent'),
        approvedLeave: count('Leave'),
        notRecorded: count('NotRecorded'),
        unconfirmedSessions: group.filter((s) => s.state === 'Open').length,
      });
    }
    await guard('attendance.monitor');
  }
  const performance: {
    subject: string;
    publishedAssessments: number;
    scored: number;
    absent: number;
    exempt: number;
    notRecorded: number;
    recordedPoints: string;
    maximumForScoredEntries: string;
  }[] = [];
  if (wide('assessment.monitor')) {
    await guard('assessment.monitor');
    const heads = await db
      .collection<Assessment>('assessments')
      .find({ schoolId: SCHOOL, date: dates, ...section, currentPublicationId: { $exists: true } })
      .limit(1001)
      .toArray();
    if (heads.length > 1000) throw new AppError('NARROW_FILTERS', 413);
    const pubs = await db
        .collection<Publication>('assessmentPublications')
        .find({ schoolId: SCHOOL, _id: { $in: heads.map((h) => h.currentPublicationId!) } })
        .toArray(),
      format = (n: bigint) => `${n / 100n}.${String(n % 100n).padStart(2, '0')}`;
    for (const id of [...new Set(pubs.map((p) => p.assessment.subjectId))]) {
      const subjectPubs = pubs.filter((p) => p.assessment.subjectId === id),
        marks = subjectPubs.flatMap((p) => p.marks),
        count = (s: string) => marks.filter((m) => m.status === s).length;
      let numerator = 0n,
        denominator = 0n;
      for (const p of subjectPubs)
        for (const m of p.marks)
          if (m.status === 'Scored' && m.scoreUnits !== undefined) {
            numerator += BigInt(m.scoreUnits);
            denominator += BigInt(p.assessment.maximumUnits);
          }
      performance.push({
        subject: subjectPubs[0].assessment.subjectName,
        publishedAssessments: subjectPubs.length,
        scored: count('Scored'),
        absent: count('Absent'),
        exempt: count('Exempt'),
        notRecorded: count('NotRecorded'),
        recordedPoints: format(numerator),
        maximumForScoredEntries: format(denominator),
      });
    }
    await guard('assessment.monitor');
  }
  let finance: Record<string, string> | null = null;
  if (wide('finance.summary')) {
    await guard('finance.summary');
    const source = await financialSummary(context, { from: q.from, to: q.to });
    finance = Object.fromEntries(
      Object.entries(source).map(([key, value]) => [
        key,
        typeof value === 'string' && /^-?\d+$/.test(value) ? pkr(value) : String(value),
      ]),
    );
    await guard('finance.summary');
  }
  const after = await actor(context);
  if (JSON.stringify(after.assignments) !== JSON.stringify(a.assignments))
    throw new AppError('AUTHORIZATION_CHANGED', 409);
  await audit(db, {
    actorId: a.user._id,
    action: 'report.analytics',
    resourceId: SCHOOL,
    requestId: crypto.randomUUID(),
    outcome: 'allowed',
  });
  return {
    from: q.from,
    to: q.to,
    sectionId: q.sectionId ?? null,
    trends: wide('attendance.monitor') ? trends : null,
    performance: wide('assessment.monitor') ? performance : null,
    finance,
    basis: {
      attendance:
        'Recorded student period statuses by local date; unconfirmed sessions are separate. Missing is never Absent.',
      academic:
        'Current published sources only; exact recorded points/maxima for Scored entries, with no inferred GPA, semester grade or percentage.',
      finance:
        'School-wide authorized exact posted journals and verified payroll/expenses. Section filters affect academic/attendance metrics only. Cash-window flows are separate from accrued opening/closing positions.',
    },
  };
}
