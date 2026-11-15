import 'server-only';
import { randomUUID, createHash } from 'node:crypto';
import { database, write, change } from '../registry/store';
import { idSchema, actor } from '../identity/policy';
import { SCHOOL, type Context } from '../identity/types';
import { AppError } from '../http';
import { rateLimit } from '../platform';
import { privateLearningStore, validateFile, fileBytes } from '../learning/files';
import { scanFileBuffer } from '../antivirus';
import { fileParent, conflict } from './service';
import { fileInput, type CommFile } from './schema';
import { finishPrivateRead } from '../private-read';
export { fileBytes };
const hash = (v: Uint8Array | string) => createHash('sha256').update(v).digest('hex');
export async function uploadFile(
  context: Context,
  kind: 'Notice' | 'Ticket',
  parentId: string,
  visibility: 'Public' | 'Internal',
  name: string,
  mime: string,
  bytes: Uint8Array,
  key: string,
) {
  idSchema.parse(parentId);
  idSchema.parse(key);
  validateFile(name, mime, bytes.length);
  const db = await database(),
    r = await fileParent(context, kind, parentId, db, undefined, true, visibility);
  await rateLimit(`communication-upload:${r.actorId}`, 30, 60);
  const objectKey = hash(`communications:${r.actorId}:${key}`),
    digest = hash(bytes),
    current = await db
      .collection<CommFile>('communicationFiles')
      .find({ schoolId: SCHOOL, ownerId: r.actorId })
      .toArray();
  if (
    !current.some((f) => f.objectKey === objectKey) &&
    (current.length >= 50 || current.reduce((n, f) => n + f.bytes, 0) + bytes.length > 1048576)
  )
    conflict('Synthetic communications quota:50 retained files /1MiB per actor.');
  await privateLearningStore.put(objectKey, bytes);
  return write(
    context,
    r.action,
    key,
    { kind, parentId, visibility, name, mime, digest },
    async (db, tx, by) => {
      await fileParent(context, kind, parentId, db, tx, true, visibility);
      const rows = await db
        .collection<CommFile>('communicationFiles')
        .find({ schoolId: SCHOOL, ownerId: by }, { session: tx })
        .toArray();
      if (rows.length >= 50 || rows.reduce((n, f) => n + f.bytes, 0) + bytes.length > 1048576)
        conflict('Synthetic retained file quota reached.');
      const f: CommFile = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        version: 1,
        parentKind: kind,
        parentId,
        visibility,
        ownerId: by,
        objectKey,
        digest,
        name,
        mime,
        bytes: bytes.length,
        attached: true,
        state: 'Quarantined',
        scan: 'Pending',
        createdAt: new Date(),
      };
      await db.collection<CommFile>('communicationFiles').insertOne(f, { session: tx });
      await change(
        db,
        tx,
        by,
        f._id,
        'Quarantine synthetic private communication attachment',
        null,
        { parentId, kind, name, bytes: f.bytes, visibility, state: f.state },
      );
      return { id: f._id, version: 1 };
    },
    async (db, tx) =>
      (await fileParent(context, kind, parentId, db, tx, true, visibility)).resource,
  );
}
export async function scanFile(
  context: Context,
  id: string,
  raw: unknown,
  key: string,
  unlink = false,
) {
  idSchema.parse(id);
  const v = fileInput.parse(raw),
    db = await database(),
    f = await db.collection<CommFile>('communicationFiles').findOne({ _id: id, schoolId: SCHOOL });
  if (!f) throw new AppError('NOT_FOUND', 404);
  const r = await fileParent(context, f.parentKind, f.parentId, db, undefined, true, f.visibility);
  if (r.actorId !== f.ownerId) throw new AppError('NOT_FOUND', 404);
  let scan: CommFile['scan'] = 'Pending';
  if (!unlink)
    try {
      const bytes = await privateLearningStore.read(f.objectKey);
      scan =
        hash(bytes) === f.digest ? await scanFileBuffer(bytes) : 'Rejected';
    } catch {
      scan = 'Unavailable';
    }
  return write(
    context,
    r.action,
    key,
    { id, ...v, unlink },
    async (db, tx, by) => {
      const old = await db
        .collection<CommFile>('communicationFiles')
        .findOne({ _id: id, schoolId: SCHOOL, ownerId: by, attached: true }, { session: tx });
      if (!old || old.version !== v.version) conflict('Attachment revision changed.');
      await fileParent(context, old.parentKind, old.parentId, db, tx, true, old.visibility);
      const next: CommFile = {
        ...old,
        version: old.version + 1,
        ...(unlink
          ? { attached: false }
          : {
              scan,
              state: scan === 'Passed' ? 'Clean' : scan === 'Rejected' ? 'Rejected' : 'Quarantined',
            }),
      };
      await db
        .collection<CommFile>('communicationFiles')
        .replaceOne({ _id: id, version: v.version }, next, { session: tx });
      await change(
        db,
        tx,
        by,
        id,
        unlink ? 'Unlink retained communication attachment' : 'Scan synthetic communication text',
        { state: old.state, scan: old.scan, attached: old.attached },
        { state: next.state, scan: next.scan, attached: next.attached },
      );
      return { id, version: next.version, state: next.state, scan: next.scan };
    },
    async (db, tx) =>
      (await fileParent(context, f.parentKind, f.parentId, db, tx, true, f.visibility)).resource,
  );
}
export async function downloadFile(context: Context, id: string) {
  idSchema.parse(id);
  const db = await database(),
    f = await db
      .collection<CommFile>('communicationFiles')
      .findOne({ _id: id, schoolId: SCHOOL, attached: true, state: 'Clean', scan: 'Passed' });
  if (!f) throw new AppError('NOT_FOUND', 404);
  await actor(context, db);
  await fileParent(context, f.parentKind, f.parentId, db, undefined, false, f.visibility);
  const bytes = await privateLearningStore.read(f.objectKey);
  await finishPrivateRead(
    context,
    db,
    'communicationFiles',
    f,
    bytes,
    { parentId: f.parentId, parentKind: f.parentKind, visibility: f.visibility },
    () => fileParent(context, f.parentKind, f.parentId, db, undefined, false, f.visibility),
  );
  return { bytes, name: f.name, mime: f.mime };
}
