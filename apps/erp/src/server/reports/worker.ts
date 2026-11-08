import 'server-only';
import { randomUUID } from 'node:crypto';
import { zipSync, strToU8 } from 'fflate';
import { database, transaction } from '../db';
import { authorize } from '../identity/policy';
import { SCHOOL, type Context } from '../identity/types';
import { audit } from '../platform';
import { AppError } from '../http';
import { reportPolicy, reportScope } from './snapshot';
import { getSnapshot } from './service';
import { type ReportJob, type ReportArtifact } from './schema';
import { reportHtml, createPdfRenderer } from './render';
import { storeArtifact, removeGeneratedObject, removeGeneratedJobFiles } from './files';
export async function expireReports() {
  const db = await database(),
    now = new Date(),
    jobs = await db
      .collection<ReportJob>('reportJobs')
      .find({
        schoolId: SCHOOL,
        expiresAt: { $lte: now },
        $or: [
          { cleanedAt: { $exists: false } },
          { cleanedAt: { $lt: new Date(now.getTime() - 60000) } },
        ],
      })
      .sort({ cleanedAt: 1, expiresAt: 1, _id: 1 })
      .limit(10)
      .toArray();
  for (const j of jobs) {
    const changed = await db.collection<ReportJob>('reportJobs').updateOne(
      { _id: j._id, state: { $ne: 'Expired' } },
      {
        $set: { state: 'Expired' },
        $unset: { leaseId: '', leaseUntil: '' },
        $inc: { version: 1 },
      },
    );
    await removeGeneratedJobFiles(j._id);
    await db
      .collection<ReportJob>('reportJobs')
      .updateOne({ _id: j._id }, { $set: { cleanedAt: now } });
    if (changed.modifiedCount)
      await audit(db, {
        actorId: j.ownerId,
        action: 'report.expire',
        resourceId: j._id,
        requestId: randomUUID(),
        outcome: 'allowed',
      });
  }
  return jobs.length;
}
export async function dispatchReport() {
  const db = await database(),
    owner = randomUUID(),
    now = new Date();
  const lock = await db
    .collection<{ _id: string; leaseUntil: Date; owner: string }>('reportWorkerLocks')
    .findOneAndUpdate(
      { _id: SCHOOL, leaseUntil: { $lte: now } },
      { $set: { owner, leaseUntil: new Date(now.getTime() + 90000) } },
      { returnDocument: 'after' },
    );
  if (!lock) return false;
  let timer: ReturnType<typeof setInterval> | undefined,
    job: ReportJob | null = null,
    renderer: Awaited<ReturnType<typeof createPdfRenderer>> | undefined;
  const written: string[] = [],
    artifacts: ReportArtifact[] = [];
  try {
    await expireReports();
    const policy = await reportPolicy(db);
    const exhausted = await db
      .collection<ReportJob>('reportJobs')
      .find({
        schoolId: SCHOOL,
        state: 'Running',
        leaseUntil: { $lte: now },
        attempt: { $gte: policy.maxAttempts },
      })
      .limit(10)
      .toArray();
    for (const j of exhausted) {
      await db.collection<ReportJob>('reportJobs').updateOne(
        { _id: j._id, state: 'Running', leaseUntil: { $lte: now } },
        {
          $set: { state: 'Failed', failures: [{ code: 'ATTEMPTS_EXHAUSTED' }] },
          $unset: { leaseId: '', leaseUntil: '' },
          $inc: { version: 1 },
        },
      );
      await audit(db, {
        actorId: j.ownerId,
        action: 'report.failed',
        resourceId: j._id,
        requestId: owner,
        outcome: 'denied',
      });
    }
    job = await db.collection<ReportJob>('reportJobs').findOneAndUpdate(
      {
        schoolId: SCHOOL,
        expiresAt: { $gt: now },
        attempt: { $lt: policy.maxAttempts },
        $or: [{ state: 'Pending' }, { state: 'Running', leaseUntil: { $lte: now } }],
      },
      {
        $set: {
          state: 'Running',
          leaseId: owner,
          leaseUntil: new Date(Date.now() + 90000),
          progress: 0,
          failures: [],
          artifactIds: [],
        },
        $unset: { releasedAt: '', releasedBy: '' },
        $inc: { attempt: 1, version: 1 },
      },
      { sort: { createdAt: 1, _id: 1 }, returnDocument: 'after' },
    );
    if (!job) return false;
    const selected = job,
      context: Context = { tokenHash: selected.tokenHash };
    let heartbeatBusy = false,
      heartbeatFailed = false;
    timer = setInterval(() => {
      if (heartbeatBusy) return;
      heartbeatBusy = true;
      void (async () => {
        await db
          .collection<{ _id: string }>('reportWorkerLocks')
          .updateOne(
            { _id: SCHOOL, owner },
            { $set: { leaseUntil: new Date(Date.now() + 90000) } },
          );
        await db
          .collection<ReportJob>('reportJobs')
          .updateOne(
            { _id: selected._id, state: 'Running', leaseId: owner },
            { $set: { leaseUntil: new Date(Date.now() + 90000) } },
          );
      })()
        .catch(() => {
          heartbeatFailed = true;
        })
        .finally(() => {
          heartbeatBusy = false;
        });
    }, 10000);
    timer.unref();
    await reportScope(context, selected.query, 'report.generate', db);
    const data = await getSnapshot(db, selected);
    renderer = await createPdfRenderer();
    const failures: { studentId?: string; code: string }[] = [],
      individuals: { name: string; bytes: Uint8Array }[] = [];
    async function live() {
      if (heartbeatFailed) throw new AppError('REPORT_LEASE_LOST', 409);
      const current = await db.collection<ReportJob>('reportJobs').findOne({
        _id: selected._id,
        state: 'Running',
        leaseId: owner,
        leaseUntil: { $gt: new Date() },
        expiresAt: { $gt: new Date() },
      });
      if (!current) throw new AppError('REPORT_LEASE_LOST', 409);
      await reportScope(context, selected.query, 'report.generate', db);
    }
    async function save(bytes: Uint8Array, kind: ReportArtifact['kind'], studentId?: string) {
      await live();
      const id = randomUUID(),
        key = `${selected._id}/${id}.${kind === 'ZIP' ? 'zip' : 'pdf'}`,
        meta = await storeArtifact(key, bytes);
      written.push(key);
      artifacts.push({
        _id: id,
        schoolId: SCHOOL,
        jobId: selected._id,
        attempt: selected.attempt,
        kind,
        purpose: 'Academic',
        ...(studentId ? { studentId } : {}),
        objectKey: key,
        ...meta,
        createdAt: new Date(),
        expiresAt: selected.expiresAt,
      });
    }
    for (const [index, student] of data.students.entries()) {
      try {
        await live();
        const pdf = await renderer.pdf(
          await reportHtml(data, selected, 'StudentPDF', student),
          selected.snapshotHash,
        );
        await save(pdf, 'StudentPDF', student.id);
        if (
          individuals.reduce((total, item) => total + item.bytes.byteLength, pdf.byteLength) >
          25 * 1024 * 1024
        )
          throw new AppError('REPORT_BUNDLE_TOO_LARGE', 409);
        individuals.push({ name: `student-${String(index + 1).padStart(3, '0')}.pdf`, bytes: pdf });
      } catch (e) {
        if (e instanceof AppError && [401, 403, 409].includes(e.status)) throw e;
        failures.push({ studentId: student.id, code: 'STUDENT_PDF_FAILED' });
      }
      await db
        .collection<ReportJob>('reportJobs')
        .updateOne(
          { _id: selected._id, state: 'Running', leaseId: owner },
          { $set: { progress: index + 1, failures } },
        );
    }
    if (!individuals.length) throw new AppError('REPORT_GENERATION_FAILED', 503);
    if (!failures.length) {
      if (selected.query.kind === 'CombinedPDF')
        await save(
          await renderer.pdf(
            await reportHtml(data, selected, 'CombinedPDF'),
            selected.snapshotHash,
          ),
          'CombinedPDF',
        );
      if (selected.query.kind === 'ClassSummary')
        await save(
          await renderer.pdf(
            await reportHtml(data, selected, 'ClassSummary'),
            selected.snapshotHash,
          ),
          'ClassSummary',
        );
      if (selected.query.kind === 'ZIP') {
        const entries: Record<string, Uint8Array> = {};
        for (const item of individuals) entries[item.name] = item.bytes;
        entries['snapshot.txt'] = strToU8(
          `Synthetic private academic snapshot\n${selected.snapshotHash}\nEligible PDFs: ${data.students.length}\nDates: ${selected.query.from} through ${selected.query.to}\nNo guardian contacts or salary data.\n`,
        );
        await save(zipSync(entries, { level: 6 }), 'ZIP');
      }
    }
    await live();
    await transaction(async (store, tx) => {
      const scope = await reportScope(context, selected.query, 'report.generate', store, tx),
        a = await authorize(context, 'report.generate', scope.resource, {
          db: store,
          tx,
          fence: true,
        });
      await store
        .collection<{ _id: string }>('registryLocks')
        .updateOne({ _id: SCHOOL }, { $inc: { sequence: 1 } }, { session: tx });
      const done = await store.collection<ReportJob>('reportJobs').updateOne(
        {
          _id: selected._id,
          state: 'Running',
          leaseId: owner,
          leaseUntil: { $gt: new Date() },
          expiresAt: { $gt: new Date() },
        },
        {
          $set: {
            state: 'Completed',
            progress: data.students.length,
            failures,
            artifactIds: artifacts.map((a) => a._id),
          },
          $unset: { leaseId: '', leaseUntil: '' },
          $inc: { version: 1 },
        },
        { session: tx },
      );
      if (!done.modifiedCount) throw new AppError('REPORT_LEASE_LOST', 409);
      await store
        .collection<ReportArtifact>('reportArtifacts')
        .insertMany(artifacts, { session: tx });
      await audit(
        store,
        {
          actorId: a.user._id,
          action: 'report.complete',
          resourceId: selected._id,
          requestId: owner,
          outcome: 'allowed',
        },
        tx,
      );
    });
    return true;
  } catch (e) {
    for (const key of written) await removeGeneratedObject(key);
    if (job) {
      const code =
        e instanceof AppError && [401, 403].includes(e.status)
          ? 'AUTHORIZATION_UNAVAILABLE'
          : e instanceof AppError
            ? e.code
            : 'REPORT_GENERATION_UNAVAILABLE';
      await db.collection<ReportJob>('reportJobs').updateOne(
        { _id: job._id, state: 'Running', leaseId: owner },
        {
          $set: { state: 'Failed', failures: [{ code }] },
          $unset: { leaseId: '', leaseUntil: '' },
          $inc: { version: 1 },
        },
      );
      await audit(db, {
        actorId: job.ownerId,
        action: 'report.failed',
        resourceId: job._id,
        requestId: owner,
        outcome: 'denied',
      });
      return true;
    }
    throw e;
  } finally {
    if (timer) clearInterval(timer);
    await renderer?.close();
    await db
      .collection<{ _id: string }>('reportWorkerLocks')
      .updateOne({ _id: SCHOOL, owner }, { $set: { leaseUntil: new Date(0), owner: '' } });
  }
}
