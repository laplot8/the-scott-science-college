import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { database, transaction } from '../db';
import { write, type Store, type Tx } from '../registry/store';
import { actor, authorize } from '../identity/policy';
import { digest, encrypt, decrypt, opaqueToken } from '../identity/crypto';
import { SCHOOL, type Context } from '../identity/types';
import { AppError } from '../http';
import { audit, rateLimit } from '../platform';
import { ownPerson } from '../academic';
import type { RegistryRecord } from '../registry/schema';
import {
  reportRequest,
  academicReportKinds,
  type ReportJob,
  type ReportSnapshot,
  type ReportData,
  type ReportArtifact,
  type DownloadGrant,
} from './schema';
import { reportScope, reportPolicy, buildSnapshot } from './snapshot';
import { readArtifact } from './files';
const missing = () => new AppError('REPORT_UNAVAILABLE', 404, 'Private report unavailable.');
function academicJob(job: ReportJob) {
  return (
    (job.purpose === undefined || job.purpose === 'Academic') &&
    reportRequest.safeParse(job.query).success
  );
}
function academicArtifact(job: ReportJob, artifact: ReportArtifact) {
  if (
    !academicJob(job) ||
    (artifact.purpose !== undefined && artifact.purpose !== 'Academic') ||
    artifact.jobId !== job._id ||
    !job.artifactIds.includes(artifact._id) ||
    artifact.objectKey !== `${job._id}/${artifact._id}.${artifact.kind === 'ZIP' ? 'zip' : 'pdf'}`
  )
    return false;
  if (artifact.kind === 'StudentPDF')
    return (
      z.uuid().safeParse(artifact.studentId).success &&
      (job.query.kind !== 'StudentPTM' || job.query.studentId === artifact.studentId)
    );
  return (
    job.query.kind !== 'StudentPTM' &&
    artifact.kind === job.query.kind &&
    artifact.studentId === undefined
  );
}
export async function getSnapshot(db: Store, job: ReportJob, tx?: Tx) {
  if (!academicJob(job)) throw missing();
  const row = await db
    .collection<ReportSnapshot>('reportSnapshots')
    .findOne({ _id: job.snapshotId, schoolId: SCHOOL }, { session: tx });
  if (!row || row.ownerId !== job.ownerId || row.hash !== job.snapshotHash)
    throw new AppError('REPORT_SOURCE_CORRUPT', 409);
  const text = decrypt(row.encrypted);
  if (digest(text) !== row.hash) throw new AppError('REPORT_SOURCE_CORRUPT', 409);
  const data = JSON.parse(text) as ReportData;
  if (
    data.schemaVersion !== 1 ||
    data.schoolId !== SCHOOL ||
    !data.syntheticOnly ||
    !Array.isArray(data.students) ||
    data.students.length > 50
  )
    throw new AppError('REPORT_SOURCE_CORRUPT', 409);
  const snapshotQuery = reportRequest.safeParse(data.query);
  if (
    !snapshotQuery.success ||
    JSON.stringify(snapshotQuery.data) !== JSON.stringify(reportRequest.parse(job.query))
  )
    throw new AppError('REPORT_SOURCE_CORRUPT', 409);
  return data;
}
export async function jobAccess(context: Context, id: string, db: Store, tx?: Tx) {
  z.uuid().parse(id);
  const a = await actor(context, db, tx),
    job = await db
      .collection<ReportJob>('reportJobs')
      .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
  if (!job || !academicJob(job)) throw missing();
  if (job.ownerId !== a.user._id) {
    if (
      !a.assignments.some(
        (r) =>
          r.roleId === 'Principal' &&
          r.grants.some(
            (g) =>
              g.action === 'report.release' && g.scope === 'school' && g.fields.includes('basic'),
          ),
      )
    )
      throw missing();
    await authorize(context, 'report.release', { _id: id, schoolId: SCHOOL }, { db, tx });
  }
  await reportScope(context, job.query, 'report.read', db, tx);
  return job;
}
export async function requestReport(context: Context, raw: unknown, key: string) {
  const q = reportRequest.parse(raw),
    a = await actor(context);
  await rateLimit(`report-request:${a.user._id}`, 10, 300);
  return write(
    context,
    'report.generate',
    key,
    { operation: 'report.request', q },
    async (db, tx, who) => {
      const data = await buildSnapshot(context, q, db, tx),
        text = JSON.stringify(data),
        hash = digest(text),
        dedupKey = digest(JSON.stringify([q, hash]));
      const existing = await db.collection<ReportJob>('reportJobs').findOne(
        {
          schoolId: SCHOOL,
          ownerId: who,
          dedupKey,
          'query.kind': { $in: [...academicReportKinds] },
          $or: [{ purpose: 'Academic' }, { purpose: { $exists: false } }],
          expiresAt: { $gt: new Date() },
          state: { $in: ['Pending', 'Running', 'Completed'] },
        },
        { session: tx },
      );
      if (existing && academicJob(existing))
        return { id: existing._id, version: existing.version, deduplicated: true };
      const p = await reportPolicy(db, tx),
        id = randomUUID(),
        snapshotId = randomUUID(),
        now = new Date();
      await db.collection<ReportSnapshot>('reportSnapshots').insertOne(
        {
          _id: snapshotId,
          schoolId: SCHOOL,
          ownerId: who,
          hash,
          encrypted: encrypt(text),
          createdAt: now,
        },
        { session: tx },
      );
      const job: ReportJob = {
        _id: id,
        schoolId: SCHOOL,
        ownerId: who,
        tokenHash: context.tokenHash,
        query: q,
        purpose: 'Academic',
        snapshotId,
        snapshotHash: hash,
        sectionLabel: data.section,
        subjectLabel: data.subject,
        dedupKey,
        state: 'Pending',
        version: 1,
        createdAt: now,
        expiresAt: new Date(now.getTime() + p.artifactMinutes * 60000),
        attempt: 0,
        total: data.students.length,
        progress: 0,
        artifactIds: [],
        failures: [],
      };
      await db.collection<ReportJob>('reportJobs').insertOne(job, { session: tx });
      return { id, version: 1, deduplicated: false };
    },
    async (db, tx) => (await reportScope(context, q, 'report.generate', db, tx)).resource,
  );
}
export async function retryReport(context: Context, id: string, raw: unknown, key: string) {
  const v = z.object({ version: z.int().positive() }).strict().parse(raw);
  return write(
    context,
    'report.generate',
    key,
    { operation: 'report.retry', id, v },
    async (db, tx, who) => {
      const job = await jobAccess(context, id, db, tx),
        policy = await reportPolicy(db, tx);
      if (
        job.ownerId !== who ||
        job.version !== v.version ||
        job.expiresAt <= new Date() ||
        job.attempt >= policy.maxAttempts ||
        !(job.state === 'Failed' || (job.state === 'Completed' && job.failures.length))
      )
        throw new AppError(
          'REPORT_RETRY_REFUSED',
          409,
          'Only the owner can retry an unexpired failed/partial job within its attempt budget.',
        );
      await db.collection<ReportJob>('reportJobs').updateOne(
        { _id: id, version: v.version },
        {
          $set: {
            state: 'Pending',
            tokenHash: context.tokenHash,
            progress: 0,
            failures: [],
            artifactIds: [],
          },
          $unset: { releasedAt: '', releasedBy: '', leaseId: '', leaseUntil: '' },
          $inc: { version: 1 },
        },
        { session: tx },
      );
      return { id, version: v.version + 1 };
    },
    async (db, tx) =>
      (
        await reportScope(
          context,
          (await jobAccess(context, id, db, tx)).query,
          'report.generate',
          db,
          tx,
        )
      ).resource,
  );
}
export async function releaseReport(context: Context, id: string, raw: unknown, key: string) {
  const v = z
    .object({ version: z.int().positive(), confirm: z.literal(true) })
    .strict()
    .parse(raw);
  return write(
    context,
    'report.release',
    key,
    { operation: 'report.release', id, v },
    async (db, tx, who) => {
      const job = await jobAccess(context, id, db, tx),
        policy = await reportPolicy(db, tx),
        a = await actor(context, db, tx);
      if (
        !a.assignments.some((r) => r.roleId === 'Principal') ||
        !policy.studentReleaseEnabled ||
        job.ownerId === who
      )
        throw new AppError(
          'INDEPENDENT_RELEASE_REQUIRED',
          403,
          'A different explicitly authorized Principal must review and release this synthetic report.',
        );
      if (
        job.version !== v.version ||
        job.state !== 'Completed' ||
        job.failures.length ||
        job.expiresAt <= new Date() ||
        job.releasedAt
      )
        throw new AppError('REPORT_RELEASE_REFUSED', 409);
      const artifacts = await db
        .collection<ReportArtifact>('reportArtifacts')
        .find(
          { _id: { $in: job.artifactIds }, schoolId: SCHOOL, jobId: id, kind: 'StudentPDF' },
          { session: tx },
        )
        .toArray();
      if (
        artifacts.length !== job.total ||
        artifacts.some((artifact) => !academicArtifact(job, artifact))
      )
        throw new AppError('REPORT_INCOMPLETE', 409);
      await db
        .collection<ReportJob>('reportJobs')
        .updateOne(
          { _id: id, version: v.version },
          { $set: { releasedBy: who, releasedAt: new Date() }, $inc: { version: 1 } },
          { session: tx },
        );
      return { id, version: v.version + 1 };
    },
    async () => ({ _id: id, schoolId: SCHOOL }),
  );
}
export async function artifactAccess(context: Context, id: string, db: Store, tx?: Tx) {
  z.uuid().parse(id);
  const a = await actor(context, db, tx),
    artifact = await db
      .collection<ReportArtifact>('reportArtifacts')
      .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
  if (!artifact) throw missing();
  const job = await db
    .collection<ReportJob>('reportJobs')
    .findOne({ _id: artifact.jobId, schoolId: SCHOOL }, { session: tx });
  if (!job || !academicArtifact(job, artifact)) throw missing();
  const own = await ownPerson(db, context, tx),
    student = own.rows.find((p) => p.data.kind === 'Student' && p._id === artifact.studentId);
  const policy = await reportPolicy(db, tx);
  if (
    student &&
    a.assignments.some((r) => r.roleId === 'Student') &&
    policy.studentReleaseEnabled &&
    job.releasedAt &&
    ['Completed', 'Expired'].includes(job.state) &&
    artifact.kind === 'StudentPDF'
  ) {
    await authorize(
      context,
      'report.read',
      { _id: id, schoolId: SCHOOL, ownerId: a.user._id },
      { db, tx },
    );
  } else await jobAccess(context, job._id, db, tx);
  if (
    job.state === 'Expired' ||
    job.expiresAt <= new Date() ||
    artifact.expiresAt <= new Date() ||
    !job.artifactIds.includes(id)
  )
    throw new AppError('REPORT_EXPIRED', 410, 'This generated report expired or was superseded.');
  // Older artifacts predate the purpose marker. Bind them to the authenticated
  // academic snapshot before issuing or honoring a download token.
  if (job.purpose === undefined || artifact.purpose === undefined) {
    const snapshot = await getSnapshot(db, job, tx);
    if (
      artifact.studentId &&
      !snapshot.students.some((student) => student.id === artifact.studentId)
    )
      throw missing();
  }
  return { a, artifact, job };
}
export async function mintDownload(context: Context, raw: unknown) {
  const v = z.object({ artifactId: z.uuid() }).strict().parse(raw),
    token = opaqueToken();
  const a = await actor(context);
  await rateLimit(`report-download:${a.user._id}`, 20, 300);
  await transaction(async (db, tx) => {
    const { artifact } = await artifactAccess(context, v.artifactId, db, tx);
    await db.collection<DownloadGrant>('reportDownloadGrants').insertOne(
      {
        _id: randomUUID(),
        schoolId: SCHOOL,
        actorId: a.user._id,
        tokenHash: context.tokenHash,
        artifactId: artifact._id,
        hash: digest(token),
        expiresAt: new Date(Date.now() + 60000),
      },
      { session: tx },
    );
    await audit(
      db,
      {
        actorId: a.user._id,
        action: 'report.download.grant',
        resourceId: artifact._id,
        requestId: randomUUID(),
        outcome: 'allowed',
      },
      tx,
    );
  });
  return { token, expiresInSeconds: 60 };
}
export async function downloadReport(context: Context, id: string, rawToken: unknown) {
  const token = z
    .string()
    .regex(/^[a-f0-9]{96}$/)
    .parse(rawToken);
  const authorized = await transaction(async (db, tx) => {
    const result = await artifactAccess(context, id, db, tx),
      now = new Date();
    const grant = await db.collection<DownloadGrant>('reportDownloadGrants').findOneAndUpdate(
      {
        schoolId: SCHOOL,
        hash: digest(token),
        actorId: result.a.user._id,
        tokenHash: context.tokenHash,
        artifactId: id,
        expiresAt: { $gt: now },
        consumedAt: { $exists: false },
      },
      { $set: { consumedAt: now } },
      { session: tx, returnDocument: 'after' },
    );
    if (!grant) throw missing();
    return result;
  });
  const bytes = await readArtifact(
      authorized.artifact.objectKey,
      authorized.artifact.hash,
      authorized.artifact.bytes,
    ),
    db = await database();
  await artifactAccess(context, id, db);
  await audit(db, {
    actorId: authorized.a.user._id,
    action: 'report.download',
    resourceId: id,
    requestId: randomUUID(),
    outcome: 'allowed',
  });
  return {
    bytes,
    mime: authorized.artifact.kind === 'ZIP' ? 'application/zip' : 'application/pdf',
    filename: `report-${id}.${authorized.artifact.kind === 'ZIP' ? 'zip' : 'pdf'}`,
  };
}
function artifactDto(a: ReportArtifact) {
  return {
    id: a._id,
    kind: a.kind,
    studentId: a.studentId ?? null,
    bytes: a.bytes,
    hash: a.hash,
    expiresAt: a.expiresAt.toISOString(),
  };
}
function literalText(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
export async function reportRoster(context: Context, raw: unknown) {
  const v = z
      .object({
        sectionId: z.uuid(),
        subjectId: z.uuid().optional(),
        from: z.string(),
        to: z.string(),
        search: z.string().trim().max(80).default(''),
        page: z.coerce.number().int().min(1).max(1000).default(1),
      })
      .strict()
      .parse(raw),
    db = await database();
  const { search, page, ...fields } = v,
    q = reportRequest.parse({ ...fields, kind: 'ClassSummary' }),
    before = await actor(context);
  await reportScope(context, q, 'report.generate', db);
  const enrollments = await db
    .collection<{ _id: string; studentId: string }>('enrollments')
    .find({ schoolId: SCHOOL, sectionId: q.sectionId, start: { $lte: q.to }, end: { $gt: q.from } })
    .limit(501)
    .toArray();
  if (enrollments.length > 500) throw new AppError('NARROW_FILTERS', 409);
  const literal = literalText(search),
    filter = {
      schoolId: SCHOOL,
      _id: { $in: enrollments.map((e) => e.studentId) },
      active: true,
      'data.kind': 'Student',
      'data.source': 'SyntheticLocal',
      ...(literal
        ? {
            $or: [
              { _id: { $regex: literal, $options: 'i' } },
              { 'data.name': { $regex: literal, $options: 'i' } },
              { 'data.code': { $regex: literal, $options: 'i' } },
            ],
          }
        : {}),
    };
  const people = await db
      .collection<RegistryRecord>('registryRecords')
      .find(filter)
      .project<{ _id: string; data: { name: string; code: string } }>({
        _id: 1,
        'data.name': 1,
        'data.code': 1,
      })
      .sort({ 'data.code': 1, _id: 1 })
      .skip((page - 1) * 25)
      .limit(25)
      .toArray(),
    total = await db.collection<RegistryRecord>('registryRecords').countDocuments(filter);
  await reportScope(context, q, 'report.generate', db);
  if (JSON.stringify((await actor(context)).assignments) !== JSON.stringify(before.assignments))
    throw new AppError('AUTHORIZATION_CHANGED', 409);
  return {
    rows: people.map((p) => ({ id: p._id, name: p.data.name, code: p.data.code })),
    total,
    page,
    hasNext: page * 25 < total,
  };
}
export async function reportView(context: Context, raw: unknown = {}) {
  const q = z
      .object({
        page: z.coerce.number().int().min(1).max(1000).default(1),
        focus: z.uuid().optional(),
      })
      .strict()
      .parse(raw),
    db = await database(),
    a = await actor(context),
    policy = await reportPolicy(db);
  if (a.needsMfa) throw new AppError('MFA_REQUIRED', 403);
  if (
    !a.assignments.some((r) =>
      r.grants.some((g) => g.action === 'report.read' && g.fields.includes('basic')),
    )
  )
    throw new AppError('FORBIDDEN', 403);
  const canGenerate = a.assignments.some((r) =>
      r.grants.some((g) => g.action === 'report.generate' && g.fields.includes('basic')),
    ),
    canReview = a.assignments.some(
      (r) =>
        r.roleId === 'Principal' &&
        r.grants.some(
          (g) =>
            g.action === 'report.release' && g.scope === 'school' && g.fields.includes('basic'),
        ),
    );
  const wideReview =
    canReview &&
    a.assignments.some((r) =>
      r.grants.some(
        (g) =>
          g.action === 'report.read' &&
          ['school', 'office'].includes(g.scope) &&
          g.fields.includes('basic'),
      ),
    );
  const filter = {
    schoolId: SCHOOL,
    'query.kind': { $in: [...academicReportKinds] },
    $or: [{ purpose: 'Academic' as const }, { purpose: { $exists: false } }],
    ...(!wideReview ? { ownerId: a.user._id } : {}),
  };
  const candidates = await db
    .collection<ReportJob>('reportJobs')
    .find(filter)
    .sort({ createdAt: -1, _id: 1 })
    .skip((q.page - 1) * 10)
    .limit(10)
    .toArray();
  if (q.focus && !candidates.some((j) => j._id === q.focus))
    candidates.unshift(await jobAccess(context, q.focus, db));
  const jobs = [];
  for (const candidate of candidates)
    try {
      const j = await jobAccess(context, candidate._id, db),
        artifacts = await db
          .collection<ReportArtifact>('reportArtifacts')
          .find({ _id: { $in: j.artifactIds }, jobId: j._id, schoolId: SCHOOL })
          .toArray();
      jobs.push({
        id: j._id,
        version: j.version,
        kind: j.query.kind,
        section: j.sectionLabel,
        subject: j.subjectLabel,
        from: j.query.from,
        to: j.query.to,
        state: j.expiresAt <= new Date() ? 'Expired' : j.state,
        total: j.total,
        progress: j.progress,
        attempt: j.attempt,
        failures: j.failures,
        createdAt: j.createdAt.toISOString(),
        expiresAt: j.expiresAt.toISOString(),
        released: !!j.releasedAt,
        canRelease:
          canReview &&
          j.ownerId !== a.user._id &&
          !j.releasedAt &&
          j.state === 'Completed' &&
          !j.failures.length &&
          j.expiresAt > new Date(),
        canRetry:
          j.ownerId === a.user._id &&
          j.attempt < policy.maxAttempts &&
          (j.state === 'Failed' || (j.state === 'Completed' && !!j.failures.length)) &&
          j.expiresAt > new Date(),
        artifacts: artifacts.filter((artifact) => academicArtifact(j, artifact)).map(artifactDto),
        snapshotHash: j.snapshotHash,
      });
    } catch (e) {
      if (!(e instanceof AppError && [403, 404].includes(e.status))) throw e;
    }
  const own = await ownPerson(db, context),
    students = own.rows.filter((p) => p.data.kind === 'Student'),
    ownReports = [];
  let ownHasNext = false;
  if (policy.studentReleaseEnabled && students.length) {
    const arts = await db
      .collection<ReportArtifact>('reportArtifacts')
      .aggregate<ReportArtifact>([
        {
          $match: {
            schoolId: SCHOOL,
            studentId: { $in: students.map((p) => p._id) },
            kind: 'StudentPDF',
            expiresAt: { $gt: new Date() },
          },
        },
        {
          $lookup: {
            from: 'reportJobs',
            localField: 'jobId',
            foreignField: '_id',
            as: 'reportJob',
          },
        },
        {
          $match: {
            'reportJob.schoolId': SCHOOL,
            'reportJob.query.kind': { $in: [...academicReportKinds] },
            $or: [{ 'reportJob.purpose': 'Academic' }, { 'reportJob.purpose': { $exists: false } }],
            'reportJob.releasedAt': { $exists: true },
            'reportJob.state': 'Completed',
            'reportJob.expiresAt': { $gt: new Date() },
          },
        },
        { $sort: { createdAt: -1, _id: 1 } },
        { $skip: (q.page - 1) * 25 },
        { $limit: 26 },
        { $project: { reportJob: 0 } },
      ])
      .toArray();
    ownHasNext = arts.length > 25;
    for (const artifact of arts.slice(0, 25))
      try {
        const access = await artifactAccess(context, artifact._id, db);
        ownReports.push({
          ...artifactDto(artifact),
          from: access.job.query.from,
          to: access.job.query.to,
        });
      } catch (e) {
        if (!(e instanceof AppError && [403, 404, 410].includes(e.status))) throw e;
      }
  }
  const fullClassAllowed = ['report.generate', 'report.read'].every((action) =>
    a.assignments.some((r) =>
      r.grants.some(
        (g) =>
          g.action === action &&
          g.fields.includes('basic') &&
          ['school', 'office'].includes(g.scope),
      ),
    ),
  );
  const after = await actor(context);
  if (JSON.stringify(after.assignments) !== JSON.stringify(a.assignments))
    throw new AppError('AUTHORIZATION_CHANGED', 409);
  return {
    canGenerate,
    canReview,
    canAnalytics: a.assignments.some(
      (r) =>
        r.roleId === 'Principal' &&
        r.grants.some(
          (g) =>
            ['attendance.monitor', 'assessment.monitor'].includes(g.action) &&
            g.scope === 'school' &&
            g.fields.includes('basic'),
        ),
    ),
    fullClassAllowed,
    jobs,
    ownReports,
    page: q.page,
    hasNext:
      ownHasNext ||
      (await db.collection<ReportJob>('reportJobs').countDocuments(filter)) > q.page * 10,
    policy: {
      approval: policy.approval,
      artifactMinutes: policy.artifactMinutes,
      maxStudents: policy.maxStudents,
      studentReleaseEnabled: policy.studentReleaseEnabled,
    },
    classScope: fullClassAllowed
      ? 'Explicit school/office report scope'
      : 'Assigned subject scope only unless separately delegated',
  };
}
export async function reportCatalog(context: Context, raw: unknown = {}) {
  const q = z
      .object({
        kind: z.enum(['GradeSection', 'Subject']),
        search: z.string().trim().max(80).default(''),
        page: z.coerce.number().int().min(1).max(1000).default(1),
      })
      .strict()
      .parse(raw),
    db = await database(),
    a = await actor(context);
  if (
    a.needsMfa ||
    !a.assignments.some((r) =>
      r.grants.some((g) => g.action === 'report.generate' && g.fields.includes('basic')),
    )
  )
    throw new AppError('FORBIDDEN', 403);
  const full = ['report.generate', 'report.read'].every((action) =>
    a.assignments.some((r) =>
      r.grants.some(
        (g) =>
          g.action === action &&
          g.fields.includes('basic') &&
          ['school', 'office'].includes(g.scope),
      ),
    ),
  );
  const loadScopes = () =>
    db
      .collection<{ _id: string; sectionId: string; subjectId: string }>('scopeAssignments')
      .find({ schoolId: SCHOOL, userId: a.user._id, revoked: false })
      .sort({ _id: 1 })
      .limit(501)
      .toArray();
  const scopes = full ? [] : await loadScopes();
  if (scopes.length > 500) throw new AppError('NARROW_FILTERS', 409);
  const literal = q.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const filter = {
    schoolId: SCHOOL,
    active: true,
    'data.kind': q.kind,
    ...(!full
      ? { _id: { $in: scopes.map((s) => (q.kind === 'GradeSection' ? s.sectionId : s.subjectId)) } }
      : {}),
    ...(literal
      ? {
          $or: [
            { _id: { $regex: literal, $options: 'i' } },
            { 'data.name': { $regex: literal, $options: 'i' } },
            { 'data.code': { $regex: literal, $options: 'i' } },
            { _id: literal },
          ],
        }
      : {}),
  };
  const rows = await db
    .collection<RegistryRecord>('registryRecords')
    .find(filter)
    .project<{ _id: string; data: { name: string; code: string } }>({
      _id: 1,
      'data.name': 1,
      'data.code': 1,
    })
    .sort({ 'data.name': 1, _id: 1 })
    .skip((q.page - 1) * 25)
    .limit(25)
    .toArray();
  const total = await db.collection<RegistryRecord>('registryRecords').countDocuments(filter),
    after = await actor(context);
  if (
    JSON.stringify(after.assignments) !== JSON.stringify(a.assignments) ||
    (!full && JSON.stringify(await loadScopes()) !== JSON.stringify(scopes))
  )
    throw new AppError('AUTHORIZATION_CHANGED', 409);
  return {
    rows: rows.map((r) => ({ id: r._id, name: r.data.name, code: r.data.code })),
    total,
    page: q.page,
    hasNext: q.page * 25 < total,
  };
}
