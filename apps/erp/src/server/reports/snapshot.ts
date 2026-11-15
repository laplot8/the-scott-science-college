import 'server-only';
import { actor, authorize } from '../identity/policy';
import { SCHOOL, type Context, type Action, type Resource } from '../identity/types';
import { AppError } from '../http';
import type { Store, Tx } from '../registry/store';
import { reference } from '../registry/store';
import type { RegistryRecord, Enrollment } from '../registry/schema';
import { addDays, type TeachingAssignment, type Occurrence } from '../scheduling/schema';
import { assignmentContext } from '../assessments/service';
import { grade, points, type Assessment, type Publication } from '../assessments/schema';
import type { AttendanceSession, StudentAttendance } from '../attendance/schema';
import type { Item, Submission } from '../learning/schema';
import { type ReportRequest, type ReportData, type ReportPolicy } from './schema';
export async function reportPolicy(db: Store, tx?: Tx) {
  const p = await db
    .collection<ReportPolicy>('reportPolicies')
    .findOne({ _id: 'synthetic-report-policy-v1', schoolId: SCHOOL }, { session: tx });
  if (
    !p ||
    !p.syntheticOnly ||
    p.approval !== 'SyntheticDemoOnly' ||
    p.maxStudents < 1 ||
    p.maxStudents > 50 ||
    p.artifactMinutes < 1 ||
    p.artifactMinutes > 60 ||
    p.maxAttempts !== 3
  )
    throw new AppError('REPORT_POLICY_PENDING', 409);
  return p;
}
export async function reportScope(
  context: Context,
  q: ReportRequest,
  action: Action,
  db: Store,
  tx?: Tx,
) {
  const who = await actor(context, db, tx);
  const wide = (permission: Action) =>
    who.assignments.some((a) =>
      a.grants.some(
        (g) =>
          g.action === permission &&
          g.fields.includes('basic') &&
          ['school', 'office'].includes(g.scope),
      ),
    );
  if (!q.subjectId && !(wide(action) && wide('report.read')))
    throw new AppError(
      'SUBJECT_SCOPE_REQUIRED',
      403,
      'Only explicitly delegated full-class reporting can omit a subject.',
    );
  const resource: Resource = {
    _id: q.sectionId,
    schoolId: SCHOOL,
    sectionId: q.sectionId,
    ...(q.subjectId ? { subjectId: q.subjectId } : {}),
    effectiveDate: q.from,
  };
  for (const date of new Set([q.from, q.to])) {
    await authorize(context, action, { ...resource, effectiveDate: date }, { db, tx });
    await authorize(context, 'report.read', { ...resource, effectiveDate: date }, { db, tx });
  }
  if (!(wide(action) && wide('report.read'))) {
    const a = await db.collection<TeachingAssignment>('scopeAssignments').findOne(
      {
        schoolId: SCHOOL,
        userId: who.user._id,
        sectionId: q.sectionId,
        subjectId: q.subjectId,
        revoked: false,
        validFrom: { $lte: q.from },
        validUntil: { $gt: q.to },
      },
      { session: tx },
    );
    if (!a) throw new AppError('FORBIDDEN', 403);
    for (const date of new Set([q.from, q.to])) await assignmentContext(db, a._id, date, tx);
  }
  const section = await reference(db, q.sectionId, 'GradeSection', tx);
  if (section.data.kind !== 'GradeSection') throw new AppError('INVALID_REFERENCE', 409);
  const year = await reference(db, section.data.yearId, 'AcademicYear', tx);
  if (year.data.kind !== 'AcademicYear' || q.from < year.data.start || q.to >= year.data.end)
    throw new AppError('INVALID_REPORT_PERIOD', 400, 'Use dates inside the section academic year.');
  const subject = q.subjectId ? await reference(db, q.subjectId, 'Subject', tx) : null;
  if (
    q.subjectId &&
    !(await db.collection<RegistryRecord>('registryRecords').findOne(
      {
        schoolId: SCHOOL,
        active: true,
        'data.kind': 'ClassSubjectOffering',
        'data.sectionId': q.sectionId,
        'data.subjectId': q.subjectId,
        'data.start': { $lte: q.to },
        'data.end': { $gt: q.from },
      },
      { session: tx },
    ))
  )
    throw new AppError(
      'REPORT_OFFERING_REQUIRED',
      409,
      'Choose a subject offered in the selected section and period.',
    );
  return { who, resource, section, year, subject };
}
export async function buildSnapshot(
  context: Context,
  q: ReportRequest,
  db: Store,
  tx: Tx,
): Promise<ReportData> {
  const scope = await reportScope(context, q, 'report.generate', db, tx),
    policy = await reportPolicy(db, tx),
    end = addDays(q.to, 1);
  const enrollments = await db
    .collection<Enrollment>('enrollments')
    .find(
      {
        schoolId: SCHOOL,
        sectionId: q.sectionId,
        start: { $lt: end },
        end: { $gt: q.from },
        ...(q.studentId ? { studentId: q.studentId } : {}),
      },
      { session: tx },
    )
    .sort({ _id: 1 })
    .limit(501)
    .toArray();
  if (enrollments.length > 500) throw new AppError('NARROW_FILTERS', 413);
  const ids = [...new Set(enrollments.map((e) => e.studentId))];
  if (!ids.length)
    throw new AppError('NO_ELIGIBLE_STUDENTS', 409, 'No dated eligible students were recorded.');
  if (ids.length > policy.maxStudents)
    throw new AppError(
      'NARROW_FILTERS',
      413,
      'Choose an individual student or narrower class scope; local class reports are bounded to50 students.',
    );
  const people = await db
    .collection<RegistryRecord>('registryRecords')
    .find({ schoolId: SCHOOL, _id: { $in: ids }, 'data.kind': 'Student' }, { session: tx })
    .sort({ 'data.code': 1, _id: 1 })
    .toArray();
  if (
    people.length !== ids.length ||
    people.some(
      (p) =>
        p.data.source !== 'SyntheticLocal' ||
        !p.data.name.startsWith('Synthetic ') ||
        !p.data.code.startsWith('DEMO-'),
    )
  )
    throw new AppError('SYNTHETIC_SOURCE_REQUIRED', 409);
  const subject = q.subjectId ? { subjectId: q.subjectId } : {},
    dates = { $gte: q.from, $lte: q.to };
  const sessions = await db
    .collection<AttendanceSession>('attendanceSessions')
    .find({ schoolId: SCHOOL, sectionId: q.sectionId, date: dates, ...subject }, { session: tx })
    .sort({ date: 1, _id: 1 })
    .limit(1001)
    .toArray();
  const attendance = await db
    .collection<StudentAttendance>('studentAttendance')
    .find(
      { schoolId: SCHOOL, sessionId: { $in: sessions.map((s) => s._id) }, studentId: { $in: ids } },
      { session: tx },
    )
    .sort({ _id: 1 })
    .limit(10001)
    .toArray();
  const heads = await db
    .collection<Assessment>('assessments')
    .find(
      {
        schoolId: SCHOOL,
        sectionId: q.sectionId,
        date: dates,
        currentPublicationId: { $exists: true },
        ...subject,
      },
      { session: tx },
    )
    .sort({ date: 1, _id: 1 })
    .limit(501)
    .toArray();
  const pubs = await db
    .collection<Publication>('assessmentPublications')
    .find(
      { schoolId: SCHOOL, _id: { $in: heads.map((h) => h.currentPublicationId!) } },
      { session: tx },
    )
    .sort({ 'assessment.date': 1, _id: 1 })
    .toArray();
  const items = await db
    .collection<Item>('learningItems')
    .find(
      {
        schoolId: SCHOOL,
        sectionId: q.sectionId,
        date: dates,
        kind: 'Assignment',
        state: 'Published',
        publishAt: { $lte: new Date() },
        ...subject,
      },
      { session: tx },
    )
    .sort({ date: 1, _id: 1 })
    .limit(501)
    .toArray();
  const submissions = await db
    .collection<Submission>('learningSubmissions')
    .find(
      {
        schoolId: SCHOOL,
        itemId: { $in: items.map((i) => i._id) },
        studentId: { $in: ids },
        state: { $in: ['Submitted', 'Reviewed'] },
      },
      { session: tx },
    )
    .sort({ attempt: -1, _id: 1 })
    .limit(5001)
    .toArray();
  if (
    sessions.length > 1000 ||
    attendance.length > 10000 ||
    heads.length > 500 ||
    items.length > 500 ||
    submissions.length > 5000
  )
    throw new AppError('NARROW_FILTERS', 413);
  const subjectIds = [...new Set([...sessions, ...heads, ...items].map((r) => r.subjectId))];
  const subjects = await db
    .collection<RegistryRecord>('registryRecords')
    .find({ schoolId: SCHOOL, _id: { $in: subjectIds }, 'data.kind': 'Subject' }, { session: tx })
    .toArray();
  const label = (id: string) =>
    subjects.find((s) => s._id === id)?.data.name ??
    lessons.find((l) => l.subjectId === id)?.subjectName ??
    'Subject not recorded';
  const eligible = (id: string, date: string) =>
    enrollments.some((e) => e.studentId === id && e.start <= date && e.end > date);
  // Open sessions and published lessons with no recorded attendance are explicit NotRecorded.
  const versions = await db
    .collection<{ _id: string }>('timetableVersions')
    .find({ schoolId: SCHOOL, state: 'Published' }, { session: tx })
    .project<{ _id: string }>({ _id: 1 })
    .toArray();
  const lessons = await db
    .collection<Occurrence>('scheduleOccurrences')
    .find(
      {
        schoolId: SCHOOL,
        sectionId: q.sectionId,
        date: dates,
        versionId: { $in: versions.map((v) => v._id) },
        ...subject,
      },
      { session: tx },
    )
    .sort({ date: 1, startMinute: 1, _id: 1 })
    .limit(1001)
    .toArray();
  if (lessons.length > 1000) throw new AppError('NARROW_FILTERS', 413);
  const retainedLessons = await db
    .collection<Occurrence>('scheduleOccurrences')
    .find({ schoolId: SCHOOL, _id: { $in: sessions.map((s) => s.occurrenceId) } }, { session: tx })
    .toArray();
  if (retainedLessons.length !== sessions.length)
    throw new AppError('REPORT_ATTENDANCE_SOURCE_UNAVAILABLE', 409);
  const periodKey = (o: Occurrence) => `${o.date}:${o.subjectId}:${o.startMinute}:${o.endMinute}`,
    recordedPeriods = retainedLessons.map(periodKey);
  // A timetable republication must not add a second missing lesson beside a retained session.
  // Conflicting retained sessions need an explicit source correction, never an invented total.
  if (new Set(recordedPeriods).size !== recordedPeriods.length)
    throw new AppError('REPORT_AMBIGUOUS_ATTENDANCE', 409);
  const attendanceSources = [
    ...sessions.map((s) => ({
      id: s._id,
      occurrenceId: s.occurrenceId,
      date: s.date,
      subjectId: s.subjectId,
    })),
    ...lessons
      .filter((l) => !recordedPeriods.includes(periodKey(l)))
      .map((l) => ({ id: '', occurrenceId: l._id, date: l.date, subjectId: l.subjectId })),
  ];
  const data: ReportData = {
    schemaVersion: 1,
    schoolId: SCHOOL,
    query: q,
    academicYear: scope.year.data.name,
    section: scope.section.data.name,
    subject: scope.subject?.data.name ?? 'All explicitly authorized subjects',
    syntheticOnly: true,
    sourceVersions: [
      ['policy', policy._id, policy.version],
      ['section', scope.section._id, scope.section.version],
      ['year', scope.year._id, scope.year.version],
      ...people.map((p) => ['person', p._id, p.version]),
      ...enrollments.map((e) => ['enrollment', e._id, e.version]),
      ...sessions.map((s) => ['attendance', s._id, s.version]),
      ...attendance.map((r) => ['attendance-record', r._id, r.version]),
      ...pubs.map((p) => ['publication', p._id, p.number, p.sourceHash]),
      ...items.map((i) => ['assignment', i._id, i.version]),
      ...submissions.map((s) => ['submission', s._id, s.version]),
      ...lessons.map((l) => ['lesson', l._id, l.versionId]),
    ],
    students: people.map((p) => ({
      id: p._id,
      name: p.data.name,
      code: p.data.code,
      attendance: attendanceSources
        .filter((s) => eligible(p._id, s.date))
        .map((s) => {
          const r = attendance.find((r) => r.sessionId === s.id && r.studentId === p._id);
          return {
            date: s.date,
            subject: label(s.subjectId),
            status: r?.status ?? 'NotRecorded',
            sourceId: r?._id ?? null,
          };
        }),
      marks: pubs
        .filter((pub) => eligible(p._id, pub.assessment.date))
        .flatMap((pub) => {
          const m = pub.marks.find((m) => m.studentId === p._id);
          return [
            {
              date: pub.assessment.date,
              subject: pub.assessment.subjectName,
              kind: pub.assessment.kind,
              title: pub.assessment.title,
              status: m?.status ?? 'NotRecorded',
              score:
                m?.status === 'Scored' && m.scoreUnits !== undefined ? points(m.scoreUnits) : null,
              maximum: points(pub.assessment.maximumUnits),
              grade:
                m?.status === 'Scored' && m.scoreUnits !== undefined
                  ? grade(m.scoreUnits, pub.assessment.maximumUnits, pub.scheme).grade
                  : null,
              remark: m?.remark ?? '',
              publicationId: pub._id,
              publicationVersion: pub.number,
            },
          ];
        }),
      assignments: items
        .filter((i) => eligible(p._id, i.date))
        .map((i) => {
          const s = submissions.find((s) => s.itemId === i._id && s.studentId === p._id);
          return {
            date: i.date,
            title: i.title,
            subject: label(i.subjectId),
            status: s?.state ?? 'NotRecorded',
            feedback: s?.state === 'Reviewed' ? (s.feedback ?? '') : '',
            sourceId: s?._id ?? i._id,
          };
        }),
    })),
  };
  if (Buffer.byteLength(JSON.stringify(data), 'utf8') > 2000000)
    throw new AppError(
      'NARROW_FILTERS',
      413,
      'The immutable source snapshot exceeds the local2MB bound. Narrow the reporting period.',
    );
  return data;
}
