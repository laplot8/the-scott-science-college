import 'server-only';
import type { mongo } from 'mongoose';
import { database } from '../db';
import { actor, authorize, localDate } from '../identity/policy';
import {
  SCHOOL,
  type Action,
  type Context,
  type Classification,
  type RoleName,
  type ScopeAssignment,
} from '../identity/types';
import { AppError } from '../http';
import { dateSchema } from '../registry/schema';
import { addDays } from '../scheduling/schema';
import { studentResults } from '../assessments/service';
import { feeView } from '../fees/service';
import { financialSummary } from '../payroll/expenses';
import { pkr } from '../finance/money';
import { audit } from '../platform';
import { schedule } from '../scheduling/service';
import { learningView, monitoredLearningCount } from '../learning/service';
import { communicationCounts, inbox } from '../communications/service';
import { dashboardQuery, journeys } from './schema';
export async function dashboardView(
  context: Context,
  raw: unknown = {},
  options: { includeCommunications?: boolean; includeLearning?: boolean; queueOnly?: boolean } = {},
) {
  const q = dashboardQuery.parse(raw),
    db = await database(),
    a = await actor(context, db);
  if (a.needsMfa) throw new AppError('MFA_REQUIRED', 403);
  const role: RoleName = q.role ?? a.assignments[0].roleId;
  const selected = a.assignments.filter((r) => r.roleId === role);
  if (!selected.length) throw new AppError('FORBIDDEN', 403, 'Choose an assigned role.');
  const grants = selected.flatMap((r) => r.grants),
    from = q.from ?? localDate(),
    to = q.to ?? from;
  dateSchema.parse(from);
  dateSchema.parse(to);
  if (to < from || to > addDays(from, 30))
    throw new AppError('INVALID_RANGE', 400, 'Choose at most 31 local dates.');
  const fingerprint = JSON.stringify(a.assignments);
  const scopeQuery = {
    schoolId: SCHOOL,
    userId: a.user._id,
    revoked: false,
    validFrom: { $lte: to },
    validUntil: { $gt: from },
  };
  const scopes = await db
    .collection<ScopeAssignment>('scopeAssignments')
    .find(scopeQuery)
    .sort({ _id: 1 })
    .toArray();
  const scopeFingerprint = JSON.stringify(scopes);
  const included = (action: Action) =>
    !options.queueOnly ||
    ['fees.read', 'payroll.office', 'expense.read', 'communication.dispatch'].includes(action);
  const has = (action: Action, field: Classification = 'basic') =>
    included(action) && grants.some((g) => g.action === action && g.fields.includes(field));
  const wide = (action: Action, field: Classification = 'basic') =>
    included(action) &&
    grants.some(
      (g) =>
        g.action === action && ['school', 'office'].includes(g.scope) && g.fields.includes(field),
    );
  const guard = async (action: Action, field: 'basic' | 'payroll' = 'basic') =>
    authorize(
      context,
      action,
      { _id: SCHOOL, schoolId: SCHOOL, ownerId: a.user._id, classification: field },
      { db },
    );
  const cards: { label: string; value: string; href: string; basis: string }[] = [];
  const exceptions: { id: string; label: string; href: string }[] = [];
  let omittedExceptions = 0;
  const add = (
    label: string,
    value: number | string,
    href: string,
    basis = 'Selected local dates, inclusive',
  ) => cards.push({ label, value: String(value), href, basis });
  const range = { $gte: from, $lte: to };
  const own = { schoolId: SCHOOL, ownerId: a.user._id };
  if (has('replacement.read')) {
    await guard('replacement.read');
    add(
      'Replacement lectures awaiting delivery or verification',
      await db.collection('extraLectureAssignments').countDocuments({
        schoolId: SCHOOL,
        date: range,
        state: { $in: ['Assigned', 'Claimed'] },
        ...(!wide('replacement.read') ? { ownerId: a.user._id } : {}),
      }),
      '/payroll',
      'Selected dates; assignment alone earns no bonus',
    );
  }
  const classScope =
    wide('attendance.monitor') || wide('assessment.monitor') || wide('schedule.read');
  if (
    q.sectionId &&
    !classScope &&
    !scopes.some((s) => s.sectionId === q.sectionId && s.validFrom <= from && s.validUntil > to)
  ) {
    // Student section membership is dated; a guessed section must not broaden own queries.
    const person = await db
      .collection('registryRecords')
      .findOne({ schoolId: SCHOOL, 'data.kind': 'Student', 'data.userId': a.user._id });
    const enrollment =
      person &&
      (await db.collection('enrollments').findOne({
        schoolId: SCHOOL,
        studentId: person._id,
        sectionId: q.sectionId,
        start: { $lte: from },
        end: { $gt: to },
      }));
    if (!enrollment) throw new AppError('FORBIDDEN', 403);
  }
  const section: Record<string, string> = q.sectionId ? { sectionId: q.sectionId } : {};
  if (has('notification.manage') && options.includeCommunications !== false) {
    const messages = await inbox(context);
    add(
      'Unread internal notifications',
      messages.unread,
      '/communications',
      'Current authorized inbox',
    );
  }
  if (has('notice.read') && options.includeCommunications !== false) {
    const communications = await communicationCounts(context);
    add(
      'Visible notices',
      communications.noticeTotal,
      '/communications',
      'Current authorized source list; independent of academic date/section filters',
    );
    add(
      'Visible support cases',
      communications.ticketTotal,
      '/communications',
      'Current authorized source list; independent of academic date/section filters',
    );
  }
  if ((has('learning.read') || has('learning.monitor')) && options.includeLearning !== false) {
    try {
      const learningTotal = wide('learning.monitor')
        ? await monitoredLearningCount(context, { from, to, ...section })
        : (await learningView(context, { from, to, ...section })).total;
      add(
        'Visible learning items',
        learningTotal,
        '/learning',
        'Authorized source count within selected date/section filters',
      );
    } catch (e) {
      if (!(e instanceof AppError && e.status === 403)) throw e;
      add('Learning', 'Profile not configured', '/registry');
    }
  }
  if (has('payroll.read') && ['Teacher', 'Staff'].includes(role)) {
    await guard('payroll.read', 'payroll');
    add(
      'Own approved payslips',
      await db
        .collection('payrollLines')
        .countDocuments({ ...own, start: { $lte: to }, end: { $gt: from } }),
      '/payroll',
      'Approved own periods overlapping selected dates; payment status in payslip',
    );
  }
  if (has('attendance.read')) {
    await guard('attendance.read');
    const sessions = await db
      .collection('attendanceSessions')
      .find({
        schoolId: SCHOOL,
        date: range,
        ...section,
        ...(!wide('attendance.monitor') && role !== 'Student'
          ? {
              teacherUserId: a.user._id,
              $or:
                scopes.length && has('attendance.take')
                  ? scopes.map((s) => ({
                      sectionId: s.sectionId,
                      subjectId: s.subjectId,
                      date: {
                        $gte: s.validFrom > from ? s.validFrom : from,
                        $lt: s.validUntil,
                        $lte: to,
                      },
                    }))
                  : [{ sectionId: 'unassigned' }],
            }
          : {}),
      })
      .project({ _id: 1 })
      .limit(5001)
      .toArray();
    if (sessions.length > 5000) throw new AppError('NARROW_FILTERS', 409);
    const attendanceFilter = {
      schoolId: SCHOOL,
      sessionId: { $in: sessions.map((s) => s._id) },
      ...(!wide('attendance.monitor') && role !== 'Teacher' ? { ownerId: a.user._id } : {}),
    };
    const statuses = await db
      .collection('studentAttendance')
      .aggregate<{ _id: string; count: number }>([
        { $match: attendanceFilter },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ])
      .toArray();
    for (const status of ['Present', 'Absent', 'Leave', 'NotRecorded'])
      add(
        `Student attendance · ${status}`,
        statuses.find((s) => s._id === status)?.count ?? 0,
        '/attendance',
        'Recorded period rows; missing sessions are not absences',
      );
    if (role !== 'Student') {
      const emp = await db
        .collection('employeeAttendance')
        .aggregate<{ _id: string; count: number }>([
          { $match: { ...own, date: range } },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ])
        .toArray();
      for (const status of ['Present', 'Absent', 'Leave', 'NotRecorded'])
        add(
          `Own attendance · ${status}`,
          emp.find((s) => s._id === status)?.count ?? 0,
          '/attendance',
          'Own recorded employee dates; verification remains separate',
        );
    }
  }
  if (has('leave.request')) {
    await guard('leave.request');
    add(
      'Own pending leave',
      await db
        .collection('leaveRequests')
        .countDocuments({ ...own, state: 'Pending', start: { $lte: to }, end: { $gt: from } }),
      '/attendance',
      'Own overlapping requests; pending is not approved leave',
    );
  }
  if (role === 'Student' && has('assessment.read')) {
    try {
      const results = await studentResults(context, { from, to });
      add('Published result records', results.rows.length, '/assessments');
    } catch (e) {
      if (!(e instanceof AppError && e.status === 403)) throw e;
      add('Published results', 'Profile not configured', '/registry');
    }
  }
  if (role === 'Student' && has('fees.read')) {
    try {
      const fees = await feeView(context, { from, to });
      add('Fee outstanding', pkr(fees.totals.outstanding), '/fees', fees.basis);
    } catch (e) {
      if (!(e instanceof AppError && e.status === 404)) throw e;
      add('Fee account', 'Profile not configured', '/registry');
    }
  }
  if (has('schedule.read')) {
    await guard('schedule.read');
    if (role === 'Student' || role === 'Teacher') {
      let lessons = 0;
      for (let start = from; start <= to; start = addDays(start, 7)) {
        const week = await schedule(context, { start, ...section });
        lessons += week.rows.filter((r) => r.date <= to).length;
      }
      add('Published lessons', lessons, '/timetable');
    }
    if (role === 'Staff')
      add(
        'Own shifts',
        'Not configured',
        '/timetable',
        'No staff shift scheduling policy is configured',
      );
    if (role === 'Teacher' || wide('schedule.manage')) {
      const allocationMatch = {
          schoolId: SCHOOL,
          revoked: false,
          validFrom: { $lte: to },
          validUntil: { $gt: from },
          ...section,
          ...(!wide('schedule.manage') ? { userId: a.user._id } : {}),
        },
        allocationLabel = 'Allocation has no published lesson in this range',
        search = q.search.toLowerCase(),
        literalSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      // Match authority before joins. Return only a bounded sorted prefix: that
      // prefix contains every candidate needed for the final merged page.
      const [allocationCount, gaps] = await Promise.all([
        db.collection('scopeAssignments').countDocuments(allocationMatch),
        db
          .collection('scopeAssignments')
          .aggregate<{
            rows: { _id: string }[];
            count: { total: number }[];
          }>([
            { $match: allocationMatch },
            { $project: { _id: 1 } },
            {
              $lookup: {
                from: 'scheduleOccurrences',
                let: { assignment: '$_id' },
                pipeline: [
                  {
                    $match: {
                      schoolId: SCHOOL,
                      date: range,
                      $expr: { $eq: ['$assignmentId', '$$assignment'] },
                    },
                  },
                  {
                    $lookup: {
                      from: 'timetableVersions',
                      localField: 'versionId',
                      foreignField: '_id',
                      pipeline: [
                        { $match: { schoolId: SCHOOL, state: 'Published' } },
                        { $project: { _id: 1 } },
                      ],
                      as: 'published',
                    },
                  },
                  { $match: { 'published.0': { $exists: true } } },
                  { $limit: 1 },
                  { $project: { _id: 1 } },
                ],
                as: 'covered',
              },
            },
            {
              $match: {
                'covered.0': { $exists: false },
                $expr: {
                  $regexMatch: {
                    input: { $concat: [allocationLabel, ' ', '$_id'] },
                    regex: literalSearch,
                    options: 'i',
                  },
                },
              },
            },
            {
              $facet: {
                rows: [{ $sort: { _id: 1 } }, { $limit: q.page * 25 }, { $project: { _id: 1 } }],
                count: [{ $count: 'total' }],
              },
            },
          ])
          .toArray(),
      ]);
      const gap = gaps[0];
      omittedExceptions += (gap?.count[0]?.total ?? 0) - (gap?.rows.length ?? 0);
      exceptions.push(
        ...(gap?.rows ?? []).map((s) => ({
          id: s._id,
          label: allocationLabel,
          href: '/timetable',
        })),
      );
      add(
        'Effective teaching allocations',
        allocationCount,
        '/timetable',
        'Assignments overlapping selected dates; gaps refer only to this range',
      );
    }
  }
  const academic = wide('assessment.monitor') || (role === 'Teacher' && has('assessment.write'));
  if (academic) {
    const action = wide('assessment.monitor') ? 'assessment.monitor' : 'assessment.read';
    await guard(action);
    const rows = await db
      .collection('assessments')
      .find({
        schoolId: SCHOOL,
        date: range,
        ...section,
        state: { $in: ['Draft', 'InReview'] },
        ...(!wide('assessment.monitor')
          ? { teacherUserId: a.user._id, assignmentId: { $in: scopes.map((s) => s._id) } }
          : {}),
      })
      .project({ _id: 1, state: 1, assignmentId: 1, date: 1 })
      .sort({ _id: 1 })
      .limit(1001)
      .toArray();
    if (rows.length > 1000) throw new AppError('NARROW_FILTERS', 409);
    for (const r of rows) {
      if (
        !wide('assessment.monitor') &&
        !scopes.some(
          (s) => s._id === r.assignmentId && s.validFrom <= r.date && s.validUntil > r.date,
        )
      )
        continue;
      exceptions.push({
        id: String(r._id),
        label: `Assessment ${r.state === 'InReview' ? 'awaiting independent review' : 'draft, not published'}`,
        href: '/assessments',
      });
    }
    add(
      'Unpublished assessments',
      exceptions.filter((e) => e.href === '/assessments').length,
      '/assessments',
    );
  }
  async function pending(
    collection: string,
    action: Action,
    label: string,
    href: string,
    extra: mongo.Document = {},
    field: 'basic' | 'payroll' = 'basic',
  ) {
    if (!wide(action, field)) return;
    await guard(action, field);
    const rows = await db
      .collection(collection)
      .find({ schoolId: SCHOOL, ...extra })
      .project({ _id: 1 })
      .sort({ _id: 1 })
      .limit(1001)
      .toArray();
    if (rows.length > 1000) throw new AppError('NARROW_FILTERS', 409);
    add(label, rows.length, href, 'Current operational queue; independent of selected dates');
    exceptions.push(...rows.map((r) => ({ id: String(r._id), label, href })));
  }
  await pending('financeApprovals', 'fees.read', 'Pending fee approvals', '/fees', {
    state: 'Pending',
  });
  await pending(
    'payrollApprovals',
    'payroll.office',
    'Pending salary proposals',
    '/payroll',
    { state: 'Pending' },
    'payroll',
  );
  await pending(
    'payrollRuns',
    'payroll.office',
    'Payroll with PolicyPending lines',
    '/payroll',
    { state: { $in: ['Draft', 'Submitted'] }, 'lines.status': 'PolicyPending' },
    'payroll',
  );
  await pending(
    'payrollRuns',
    'payroll.office',
    'Submitted payroll awaiting review',
    '/payroll',
    { state: 'Submitted' },
    'payroll',
  );
  await pending('expenseEntries', 'expense.read', 'Pending expenses', '/payroll', {
    state: 'Pending',
  });
  await pending(
    'outboxEvents',
    'communication.dispatch',
    'Failed internal notifications',
    '/communications',
    { kind: { $in: ['notice-notify', 'ticket-notify'] }, state: 'Failed' },
  );
  if (wide('roles.manage')) {
    await guard('roles.manage');
    add(
      'Denied authorization events',
      await db.collection('auditEvents').countDocuments({
        outcome: 'denied',
        occurredAt: {
          $gte: new Date(`${from}T00:00:00+05:00`),
          $lt: new Date(`${addDays(to, 1)}T00:00:00+05:00`),
        },
      }),
      '/accounts',
      'Denied checks in selected Karachi dates; aggregate only, no private audit payload',
    );
  }
  if (wide('finance.summary')) {
    await guard('finance.summary');
    const summary = await financialSummary(context, { from, to });
    for (const [key, value] of Object.entries(summary))
      if (typeof value === 'string' && /^-?\d+$/.test(value))
        add(
          `Finance · ${key}`,
          pkr(value),
          '/payroll',
          'Exact posted journal; cash date vs accrual basis shown in Khata',
        );
  }
  const current = await actor(context, db),
    currentScopes = await db
      .collection<ScopeAssignment>('scopeAssignments')
      .find(scopeQuery)
      .sort({ _id: 1 })
      .toArray();
  if (
    current.needsMfa ||
    JSON.stringify(current.assignments) !== fingerprint ||
    JSON.stringify(currentScopes) !== scopeFingerprint
  )
    throw new AppError('AUTHORIZATION_CHANGED', 409);
  await audit(db, {
    actorId: a.user._id,
    action: 'dashboard.read',
    resourceId: SCHOOL,
    requestId: crypto.randomUUID(),
    outcome: 'allowed',
  });
  const filtered = exceptions
    .filter((e) => `${e.label} ${e.id}`.toLowerCase().includes(q.search.toLowerCase()))
    .sort((x, y) => x.label.localeCompare(y.label) || x.id.localeCompare(y.id));
  return {
    role,
    roles: a.assignments.map((r) => r.roleId),
    from,
    to,
    sectionId: q.sectionId ?? '',
    search: q.search,
    page: q.page,
    total: filtered.length + omittedExceptions,
    cards,
    exceptions: filtered.slice((q.page - 1) * 25, q.page * 25),
    hasNext: q.page * 25 < filtered.length + omittedExceptions,
    journeys: journeys.filter((j) => j.roles.includes(role) && has(j.action)),
    timezone: 'Asia/Karachi',
    syntheticOnly: true,
  };
}
