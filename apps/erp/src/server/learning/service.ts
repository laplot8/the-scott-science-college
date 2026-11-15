import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { database, write, change, type Store, type Tx } from '../registry/store';
import { actor, authorize, idSchema, localDate } from '../identity/policy';
import { SCHOOL, type Context, type Action } from '../identity/types';
import { liveLesson, ownPerson, enrolled } from '../academic';
import { addDays, type Occurrence } from '../scheduling/schema';
import { AppError } from '../http';
import { dateSchema } from '../registry/schema';
import {
  itemInput,
  editInput,
  transitionInput,
  submissionInput,
  submissionEdit,
  submitInput,
  feedbackInput,
  policyInput,
  type Item,
  type Submission,
  type LearningFile,
  type LearningPolicy,
} from './schema';
export function conflict(message: string): never {
  throw new AppError('LEARNING_CONFLICT', 409, message);
}
export async function policy(db: Store, tx?: Tx) {
  const p = await db
    .collection<LearningPolicy>('learningPolicies')
    .findOne({ schoolId: SCHOOL, active: true }, { session: tx });
  if (!p?.syntheticOnly)
    throw new AppError(
      'POLICY_PENDING',
      409,
      'Only explicit synthetic local learning policy is supported.',
    );
  return p;
}
async function cutoff(db: Store, date: string, tx?: Tx) {
  const p = await policy(db, tx);
  if (date < addDays(localDate(), -p.editDays))
    conflict(
      `Synthetic edit cutoff is ${p.editDays} days. Request institutional policy review for older records.`,
    );
}
type ItemReference = Pick<
  Item,
  'assignmentId' | 'teacherUserId' | 'sectionId' | 'subjectId' | 'yearId' | 'date' | 'offeringId'
>;
function assertItemReferences(item: ItemReference, lesson: Awaited<ReturnType<typeof liveLesson>>) {
  if (
    item.assignmentId !== lesson.a._id ||
    item.teacherUserId !== lesson.o.teacherUserId ||
    item.sectionId !== lesson.o.sectionId ||
    item.subjectId !== lesson.o.subjectId ||
    item.yearId !== lesson.o.yearId ||
    item.date !== lesson.o.date ||
    item.offeringId !== lesson.a.offeringId
  )
    conflict('Academic references changed.');
}
export async function itemAccess(
  context: Context,
  id: string,
  mode: 'read' | 'write' | 'review' = 'read',
  db?: Store,
  tx?: Tx,
) {
  idSchema.parse(id);
  const store = db ?? (await database());
  const item = await store
    .collection<Item>('learningItems')
    .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
  if (!item) throw new AppError('NOT_FOUND', 404);
  const lesson = await liveLesson(store, item.occurrenceId, tx, true);
  // Stored references are server derived; fail closed if any relationship changed.
  assertItemReferences(item, lesson);
  const own = await ownPerson(store, context, tx),
    a = own.actor;
  let action: Action;
  let resource = lesson.resource;
  if (mode === 'write' || mode === 'review' || a.user._id === item.teacherUserId) {
    if (a.user._id !== item.teacherUserId) throw new AppError('FORBIDDEN', 403);
    action = mode === 'review' ? 'learning.review' : 'learning.write';
  } else if (a.assignments.some((r) => r.grants.some((g) => g.action === 'learning.monitor')))
    action = 'learning.monitor';
  else {
    const student = own.rows.find((p) => p.data.kind === 'Student');
    if (
      !student ||
      item.state !== 'Published' ||
      item.publishAt > new Date() ||
      !(await enrolled(store, student._id, item.sectionId, item.date, tx))
    )
      throw new AppError(
        'FORBIDDEN',
        403,
        'This learning record is outside your enrollment or publication audience.',
      );
    action = 'learning.read';
    resource = { ...resource, ownerId: a.user._id };
  }
  await authorize(context, action, resource, { db: store, tx });
  return {
    item,
    resource,
    action,
    actor: a,
    student: own.rows.find((p) => p.data.kind === 'Student'),
  };
}
export async function createItem(context: Context, raw: unknown, key: string) {
  const v = itemInput.parse(raw);
  return write(
    context,
    'learning.write',
    key,
    v,
    async (db, tx, by) => {
      const { o, a } = await liveLesson(db, v.occurrenceId, tx);
      if (o.teacherUserId !== by) throw new AppError('FORBIDDEN', 403);
      await cutoff(db, o.date, tx);
      const { _id: id } = a,
        now = new Date();
      const item: Item = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        version: 1,
        kind: v.kind,
        occurrenceId: o._id,
        teacherUserId: by,
        assignmentId: id,
        offeringId: a.offeringId,
        yearId: o.yearId,
        sectionId: o.sectionId,
        subjectId: o.subjectId,
        date: o.date,
        title: v.title,
        body: v.body,
        publishAt: new Date(v.publishAt),
        ...(v.dueAt ? { dueAt: new Date(v.dueAt) } : {}),
        state: 'Draft',
        createdAt: now,
        updatedAt: now,
      };
      await db.collection<Item>('learningItems').insertOne(item, { session: tx });
      await change(db, tx, by, item._id, v.reason, null, item);
      return { id: item._id, version: 1 };
    },
    async (db, tx) => (await liveLesson(db, v.occurrenceId, tx)).resource,
  );
}
export async function editItem(context: Context, id: string, raw: unknown, key: string) {
  const v = editInput.parse(raw);
  return write(
    context,
    'learning.write',
    key,
    { id, ...v },
    async (db, tx, by) => {
      const { item } = await itemAccess(context, id, 'write', db, tx);
      if (item.version !== v.version || item.state !== 'Draft')
        conflict('Only the current Draft can be edited. Revise a publication explicitly first.');
      await cutoff(db, item.date, tx);
      const next = {
        ...item,
        title: v.title,
        body: v.body,
        publishAt: v.publishAt ? new Date(v.publishAt) : item.publishAt,
        ...(v.dueAt ? { dueAt: new Date(v.dueAt) } : {}),
        version: item.version + 1,
        updatedAt: new Date(),
      };
      if (
        (next.kind === 'Assignment' && (!next.dueAt || next.dueAt <= next.publishAt)) ||
        (next.kind !== 'Assignment' && v.dueAt)
      )
        conflict('Deadline must follow publication and applies only to assignments.');
      await db
        .collection<Item>('learningItems')
        .replaceOne({ _id: id, version: v.version }, next, { session: tx });
      await change(db, tx, by, id, v.reason, item, next);
      return { id, version: next.version };
    },
    async (db, tx) => (await itemAccess(context, id, 'write', db, tx)).resource,
  );
}
async function cleanAttachments(db: Store, parentId: string, tx: Tx) {
  const bad = await db
    .collection<LearningFile>('learningFiles')
    .findOne(
      { schoolId: SCHOOL, parentId, attached: true, state: { $ne: 'Clean' } },
      { session: tx },
    );
  if (bad)
    conflict(
      'Every attached file must pass the local text scanner before publication/submission. Unlink rejected files.',
    );
}
export async function transitionItem(context: Context, id: string, raw: unknown, key: string) {
  const v = transitionInput.parse(raw);
  return write(
    context,
    'learning.write',
    key,
    { id, ...v },
    async (db, tx, by) => {
      const { item } = await itemAccess(context, id, 'write', db, tx);
      if (item.version !== v.version) conflict('A newer revision exists. Reload.');
      if (v.transition !== 'Archive') await cutoff(db, item.date, tx);
      const state =
        v.transition === 'Publish' ? 'Published' : v.transition === 'Revise' ? 'Draft' : 'Archived';
      if (
        (v.transition === 'Publish' && item.state !== 'Draft') ||
        (v.transition === 'Revise' && item.state !== 'Published') ||
        item.state === 'Archived'
      )
        conflict('Invalid publication transition.');
      if (state === 'Published') await cleanAttachments(db, id, tx);
      const next = { ...item, state, version: item.version + 1, updatedAt: new Date() } as Item;
      await db
        .collection<Item>('learningItems')
        .replaceOne({ _id: id, version: v.version }, next, { session: tx });
      await change(db, tx, by, id, v.reason, item, next);
      if (state === 'Published')
        await db.collection('outboxEvents').insertOne(
          {
            id: randomUUID(),
            schoolId: SCHOOL,
            kind: 'learning-published',
            resourceId: id,
            revision: next.version,
            state: 'PendingInternal',
            attempt: 0,
            createdAt: new Date(),
          },
          { session: tx },
        );
      return { id, version: next.version };
    },
    async (db, tx) => (await itemAccess(context, id, 'write', db, tx)).resource,
  );
}
async function studentAssignment(context: Context, id: string, db: Store, tx?: Tx) {
  const r = await itemAccess(context, id, 'read', db, tx);
  if (
    r.item.kind !== 'Assignment' ||
    r.item.state !== 'Published' ||
    r.item.publishAt > new Date() ||
    !r.student ||
    r.student.data.kind !== 'Student' ||
    !(await enrolled(db, r.student._id, r.item.sectionId, localDate(), tx))
  )
    throw new AppError(
      'FORBIDDEN',
      403,
      'An active enrolled student and published assignment are required.',
    );
  await authorize(
    context,
    'learning.submit',
    { _id: id, schoolId: SCHOOL, ownerId: r.actor.user._id },
    { db, tx },
  );
  return { ...r, student: r.student };
}
export async function createSubmission(context: Context, raw: unknown, key: string) {
  const v = submissionInput.parse(raw);
  return write(
    context,
    'learning.submit',
    key,
    v,
    async (db, tx, by) => {
      const { item, student } = await studentAssignment(context, v.itemId, db, tx);
      const s: Submission = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        version: 1,
        itemId: item._id,
        studentId: student._id,
        studentCode: student.data.code,
        ownerId: by,
        text: v.text,
        state: 'Draft',
        attempt: 0,
        updatedAt: new Date(),
      };
      await db.collection<Submission>('learningSubmissions').insertOne(s, { session: tx });
      await change(db, tx, by, s._id, 'Create own synthetic submission', null, s);
      return { id: s._id, version: 1 };
    },
    async (db, tx) => {
      const r = await studentAssignment(context, v.itemId, db, tx);
      return { _id: r.item._id, schoolId: SCHOOL, ownerId: r.actor.user._id };
    },
  );
}
export async function submissionAccess(
  context: Context,
  id: string,
  db: Store,
  tx?: Tx,
  review = false,
) {
  idSchema.parse(id);
  const s = await db
    .collection<Submission>('learningSubmissions')
    .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
  if (!s) throw new AppError('NOT_FOUND', 404);
  const r = await itemAccess(context, s.itemId, review ? 'review' : 'read', db, tx);
  if (!review && s.ownerId !== r.actor.user._id) throw new AppError('FORBIDDEN', 403);
  if (review && s.state === 'Draft')
    throw new AppError('FORBIDDEN', 403, 'Unsubmitted student drafts are private.');
  if (!review) await studentAssignment(context, s.itemId, db, tx);
  return {
    s,
    ...r,
    resource: review ? r.resource : { _id: s._id, schoolId: SCHOOL, ownerId: s.ownerId },
  };
}
export async function editSubmission(
  context: Context,
  id: string,
  raw: unknown,
  key: string,
  submit = false,
) {
  const v = submit ? submitInput.parse(raw) : submissionEdit.parse(raw);
  return write(
    context,
    'learning.submit',
    key,
    { id, ...v, submit },
    async (db, tx, by) => {
      const { s, item } = await submissionAccess(context, id, db, tx);
      if (s.version !== v.version) conflict('A newer submission exists. Reload.');
      const p = await policy(db, tx),
        now = new Date();
      if (submit) {
        if (s.state !== 'Draft') conflict('Revise your text first to create another attempt.');
        if (!item.dueAt) conflict('Deadline missing.');
        if (now > item.dueAt && p.lateMode === 'Reject')
          conflict('Synthetic policy rejects late submissions. Your draft is retained.');
        await cleanAttachments(db, id, tx);
      }
      const next: Submission = submit
        ? {
            ...s,
            state: 'Submitted',
            attempt: s.attempt + 1,
            submittedAt: now,
            firstSubmittedAt: s.firstSubmittedAt ?? now,
            late: now > item.dueAt!,
            policyId: p._id,
            policyVersion: p.version,
            feedback: undefined,
            reviewedAt: undefined,
            reviewedBy: undefined,
            version: s.version + 1,
            updatedAt: now,
          }
        : {
            ...s,
            text: 'text' in v ? v.text : s.text,
            state: 'Draft',
            version: s.version + 1,
            updatedAt: now,
          };
      if (submit) {
        delete next.feedback;
        delete next.reviewedAt;
        delete next.reviewedBy;
      }
      await db
        .collection<Submission>('learningSubmissions')
        .replaceOne({ _id: id, version: v.version }, next, { session: tx });
      await change(
        db,
        tx,
        by,
        id,
        submit ? 'Submit explicit synthetic attempt' : 'Revise own synthetic submission',
        s,
        next,
      );
      return { id, version: next.version };
    },
    async (db, tx) => (await submissionAccess(context, id, db, tx)).resource,
  );
}
export async function reviewSubmission(context: Context, id: string, raw: unknown, key: string) {
  const v = feedbackInput.parse(raw);
  return write(
    context,
    'learning.review',
    key,
    { id, ...v },
    async (db, tx, by) => {
      const { s } = await submissionAccess(context, id, db, tx, true);
      if (s.version !== v.version) conflict('A newer attempt exists. Reload.');
      const next: Submission = {
        ...s,
        feedback: v.feedback,
        state: 'Reviewed',
        reviewedAt: new Date(),
        reviewedBy: by,
        version: s.version + 1,
        updatedAt: new Date(),
      };
      await db
        .collection<Submission>('learningSubmissions')
        .replaceOne({ _id: id, version: v.version }, next, { session: tx });
      await change(
        db,
        tx,
        by,
        id,
        'Record qualitative teacher feedback; no academic mark',
        s,
        next,
      );
      return { id, version: next.version };
    },
    async (db, tx) => (await submissionAccess(context, id, db, tx, true)).resource,
  );
}
export async function updatePolicy(context: Context, raw: unknown, key: string) {
  const v = policyInput.parse(raw);
  return write(context, 'learning.policy', key, v, async (db, tx, by) => {
    const old = await policy(db, tx);
    if (old.version !== v.version) conflict('Policy changed. Reload.');
    await db
      .collection<LearningPolicy>('learningPolicies')
      .updateOne({ _id: old._id, active: true }, { $set: { active: false } }, { session: tx });
    const next = {
      ...old,
      _id: randomUUID(),
      editDays: v.editDays,
      lateMode: v.lateMode,
      version: old.version + 1,
    };
    await db.collection<LearningPolicy>('learningPolicies').insertOne(next, { session: tx });
    await change(db, tx, by, next._id, v.reason, old, next);
    return { id: next._id, version: next.version };
  });
}
export async function fileParent(
  context: Context,
  parentId: string,
  parentKind: 'Item' | 'Submission',
  db: Store,
  tx?: Tx,
  mutate = false,
) {
  if (parentKind === 'Item') {
    const r = await itemAccess(context, parentId, mutate ? 'write' : 'read', db, tx);
    if (mutate && r.item.state !== 'Draft') conflict('Files can change only on a Draft.');
    if (mutate) await cutoff(db, r.item.date, tx);
    return { resource: r.resource, action: r.action };
  }
  const a = await actor(context, db, tx),
    s = await db
      .collection<Submission>('learningSubmissions')
      .findOne({ _id: idSchema.parse(parentId), schoolId: SCHOOL }, { session: tx });
  if (!s) throw new AppError('NOT_FOUND', 404);
  const own = s.ownerId === a.user._id,
    r = await submissionAccess(context, parentId, db, tx, !own);
  if (mutate && (!own || s.state !== 'Draft'))
    conflict('Only your own draft submission accepts files.');
  return {
    resource: r.resource,
    action: own ? ('learning.submit' as const) : ('learning.review' as const),
  };
}
export async function learningView(context: Context, query: Record<string, string> = {}) {
  const q = z
    .object({
      from: dateSchema.optional(),
      to: dateSchema.optional(),
      sectionId: idSchema.optional(),
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
      page: z.coerce.number().int().min(1).max(10000).default(1),
      sort: z.enum(['newest', 'oldest']).default('newest'),
      kind: z.enum(['All', 'Diary', 'Assignment', 'Material']).default('All'),
      search: z.string().trim().max(80).default(''),
    })
    .strict()
    .refine((v) => !v.from || !v.to || v.from <= v.to, 'Invalid date range.')
    .parse(query);
  const db = await database(),
    a = await actor(context, db),
    own = await ownPerson(db, context),
    student = own.rows.find((p) => p.data.kind === 'Student'),
    teacher = a.assignments.some((r) => r.grants.some((g) => g.action === 'learning.write')),
    monitor = a.assignments.some((r) => r.grants.some((g) => g.action === 'learning.monitor'));
  if (!teacher && !monitor && !student) throw new AppError('FORBIDDEN', 403);
  await authorize(
    context,
    monitor ? 'learning.monitor' : 'learning.read',
    {
      _id: SCHOOL,
      schoolId: SCHOOL,
      ownerId: a.user._id,
    },
    { db },
  );
  const memberships =
    !teacher && !monitor && student
      ? await db
          .collection<import('../registry/schema').Enrollment>('enrollments')
          .find({ schoolId: SCHOOL, studentId: student._id })
          .limit(501)
          .toArray()
      : [];
  if (memberships.length > 500)
    conflict('Narrow retained enrollment history before exceeding500 source memberships.');
  const literal = q.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const candidates = await db
    .collection<Item>('learningItems')
    .find({
      schoolId: SCHOOL,
      ...(q.sectionId ? { sectionId: q.sectionId } : {}),
      ...(q.kind !== 'All' ? { kind: q.kind } : {}),
      ...(q.from || q.to
        ? { date: { ...(q.from ? { $gte: q.from } : {}), ...(q.to ? { $lte: q.to } : {}) } }
        : {}),
      ...(q.date ? { date: q.date } : {}),
      ...(literal
        ? {
            $or: [
              { title: { $regex: literal, $options: 'i' } },
              { body: { $regex: literal, $options: 'i' } },
            ],
          }
        : {}),
      ...(teacher && !monitor ? { teacherUserId: a.user._id } : {}),
      ...(!teacher && !monitor
        ? { state: 'Published' as const, publishAt: { $lte: new Date() } }
        : {}),
      ...(!teacher && !monitor
        ? {
            $and: [
              {
                $or: memberships.length
                  ? memberships.map((e) => ({
                      sectionId: e.sectionId,
                      date: { $gte: e.start, $lt: e.end },
                    }))
                  : [{ sectionId: 'unenrolled' }],
              },
            ],
          }
        : {}),
    })
    .sort({ date: q.sort === 'newest' ? -1 : 1, _id: 1 })
    .limit(2001)
    .toArray();
  if (candidates.length > 2000)
    conflict(
      'Local learning index limit reached; refine institutional scale design before larger imports.',
    );
  const allowed: Item[] = [];
  for (const item of candidates) {
    try {
      await itemAccess(context, item._id, 'read', db);
      allowed.push(item);
    } catch (e) {
      if (!(e instanceof AppError && [403, 409].includes(e.status))) throw e;
    }
  }
  const filtered = allowed.filter(
      (i) =>
        (!q.from || i.date >= q.from) &&
        (!q.to || i.date <= q.to) &&
        (!q.sectionId || i.sectionId === q.sectionId) &&
        (!q.date || i.date === q.date) &&
        (q.kind === 'All' || i.kind === q.kind) &&
        (!q.search || `${i.title} ${i.body}`.toLowerCase().includes(q.search.toLowerCase())),
    ),
    items = filtered.slice((q.page - 1) * 20, q.page * 20);
  const submissions = await db
    .collection<Submission>('learningSubmissions')
    .find({
      schoolId: SCHOOL,
      itemId: { $in: items.map((i) => i._id) },
      $or: [
        { ownerId: a.user._id },
        {
          itemId: { $in: items.filter((i) => i.teacherUserId === a.user._id).map((i) => i._id) },
          state: { $ne: 'Draft' as const },
        },
      ],
    })
    .sort({ updatedAt: -1 })
    .limit(501)
    .toArray();
  if (submissions.length > 500) conflict('Local review limit500 reached.');
  const files = await db
    .collection<LearningFile>('learningFiles')
    .find({
      schoolId: SCHOOL,
      attached: true,
      parentId: { $in: [...items.map((i) => i._id), ...submissions.map((s) => s._id)] },
    })
    .toArray();
  const lessons = [];
  if (teacher)
    for (const o of await db
      .collection<Occurrence>('scheduleOccurrences')
      .find({ schoolId: SCHOOL, teacherUserId: a.user._id })
      .sort({ date: -1 })
      .limit(500)
      .toArray()) {
      try {
        await liveLesson(db, o._id);
        lessons.push({ id: o._id, date: o.date, sectionId: o.sectionId, subjectId: o.subjectId });
      } catch (e) {
        if (!(e instanceof AppError && [403, 409].includes(e.status))) throw e;
      }
    }
  const today = localDate(),
    tomorrow = addDays(today, 1),
    p = await policy(db);
  const names = await db
    .collection<{ _id: string; data: { name: string } }>('registryRecords')
    .find({
      schoolId: SCHOOL,
      _id: {
        $in: [
          ...allowed.flatMap((i) => [i.sectionId, i.subjectId]),
          ...lessons.flatMap((o) => [o.sectionId, o.subjectId]),
        ],
      },
    })
    .toArray();
  const name = (id: string) =>
    names.find((n) => n._id === id)?.data.name ?? 'Reference unavailable';
  const diaryDate = q.date ?? today;
  const diaryGroups = new Map<
    string,
    {
      sectionName: string;
      subjectName: string;
      date: string;
      entries: { id: string; title: string; kind: Item['kind'] }[];
    }
  >();
  for (const i of allowed.filter(
    (i) => i.date === diaryDate && i.state === 'Published' && i.publishAt <= new Date(),
  )) {
    const key = `${i.sectionId}:${i.subjectId}`,
      group = diaryGroups.get(key) ?? {
        sectionName: name(i.sectionId),
        subjectName: name(i.subjectId),
        date: diaryDate,
        entries: [],
      };
    group.entries.push({ id: i._id, title: i.title, kind: i.kind });
    diaryGroups.set(key, group);
  }
  return {
    diaryDate,
    diaryGroups: [...diaryGroups.values()].sort(
      (a, b) =>
        a.subjectName.localeCompare(b.subjectName) || a.sectionName.localeCompare(b.sectionName),
    ),
    items: items.map((i) => ({
      ...i,
      sectionName: name(i.sectionId),
      subjectName: name(i.subjectId),
      publishAt: i.publishAt.toISOString(),
      dueAt: i.dueAt?.toISOString(),
      createdAt: i.createdAt.toISOString(),
      updatedAt: i.updatedAt.toISOString(),
    })),
    submissions: submissions.map((s) => ({
      ...s,
      submittedAt: s.submittedAt?.toISOString(),
      firstSubmittedAt: s.firstSubmittedAt?.toISOString(),
      reviewedAt: s.reviewedAt?.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
    })),
    files: files.map((f) => ({
      _id: f._id,
      parentId: f.parentId,
      parentKind: f.parentKind,
      version: f.version,
      name: f.name,
      mime: f.mime,
      bytes: f.bytes,
      state: f.state,
      scan: f.scan,
    })),
    lessons: lessons.map((o) => ({
      ...o,
      sectionName: name(o.sectionId),
      subjectName: name(o.subjectId),
    })),
    policy: p,
    total: filtered.length,
    page: q.page,
    studentId: student?._id,
    widgets: {
      today: allowed.filter(
        (i) => i.state === 'Published' && i.publishAt <= new Date() && i.date === today,
      ).length,
      tomorrow: allowed.filter(
        (i) => i.state === 'Published' && i.publishAt <= new Date() && i.date === tomorrow,
      ).length,
      deadlines: allowed
        .filter(
          (i) =>
            i.kind === 'Assignment' &&
            i.state === 'Published' &&
            i.publishAt <= new Date() &&
            i.dueAt &&
            i.dueAt >= new Date(),
        )
        .sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime())
        .slice(0, 10)
        .map((i) => ({ id: i._id, title: i.title, dueAt: i.dueAt!.toISOString() })),
    },
    today,
    tomorrow,
  };
}

// Aggregate-only school/office monitor path: no bodies, files or student work.
// Reuse the same source-reference and current lesson/authorization contracts as
// itemAccess, once per distinct lesson rather than once per retained item.
export async function monitoredLearningCount(context: Context, raw: unknown) {
  const q = z
      .object({ from: dateSchema, to: dateSchema, sectionId: z.uuid().optional() })
      .strict()
      .parse(raw),
    db = await database(),
    before = await actor(context, db),
    resource = { _id: SCHOOL, schoolId: SCHOOL };
  if (
    !before.assignments.some((r) =>
      r.grants.some(
        (g) =>
          g.action === 'learning.monitor' &&
          ['school', 'office'].includes(g.scope) &&
          g.fields.includes('basic'),
      ),
    )
  )
    throw new AppError('FORBIDDEN', 403);
  await authorize(context, 'learning.monitor', resource, { db });
  const rows = await db
    .collection<Item>('learningItems')
    .find({
      schoolId: SCHOOL,
      date: { $gte: q.from, $lte: q.to },
      ...(q.sectionId ? { sectionId: q.sectionId } : {}),
    })
    .project<ItemReference & Pick<Item, '_id' | 'occurrenceId'>>({
      _id: 1,
      occurrenceId: 1,
      assignmentId: 1,
      teacherUserId: 1,
      sectionId: 1,
      subjectId: 1,
      yearId: 1,
      date: 1,
      offeringId: 1,
    })
    .limit(2001)
    .toArray();
  if (rows.length > 2000)
    conflict('Narrow the local learning source range before exceeding2000 records.');
  const valid = new Map<
    string,
    { lesson: Awaited<ReturnType<typeof liveLesson>>; action: Action }
  >();
  for (const id of new Set(rows.map((r) => r.occurrenceId))) {
    try {
      const lesson = await liveLesson(db, id, undefined, true),
        action = lesson.o.teacherUserId === before.user._id ? 'learning.write' : 'learning.monitor';
      await authorize(context, action, lesson.resource, { db });
      valid.set(id, { lesson, action });
    } catch (e) {
      if (!(e instanceof AppError && [403, 409].includes(e.status))) throw e;
    }
  }
  let total = 0;
  for (const row of rows) {
    const found = valid.get(row.occurrenceId);
    if (!found) continue;
    try {
      assertItemReferences(row, found.lesson);
      total++;
    } catch (e) {
      if (!(e instanceof AppError && e.status === 409)) throw e;
    }
  }
  for (const [id, grant] of valid) {
    const current = await liveLesson(db, id, undefined, true);
    if (JSON.stringify(current) !== JSON.stringify(grant.lesson))
      throw new AppError('SOURCE_CHANGED', 409);
    await authorize(context, grant.action, current.resource, { db });
  }
  const after = await actor(context, db);
  if (JSON.stringify(after.assignments) !== JSON.stringify(before.assignments))
    throw new AppError('AUTHORIZATION_CHANGED', 409);
  await authorize(context, 'learning.monitor', resource, { db });
  return total;
}
