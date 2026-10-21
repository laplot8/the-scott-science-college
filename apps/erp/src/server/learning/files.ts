import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, open, readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { database, write, change } from '../registry/store';
import { actor, idSchema } from '../identity/policy';
import { SCHOOL, type Context } from '../identity/types';
import { AppError } from '../http';
import { rateLimit } from '../platform';
import { fileParent, conflict } from './service';
import { fileActionInput, type LearningFile } from './schema';
import { finishPrivateRead } from '../private-read';
const run = promisify(execFile);
const MAX_BYTES = 65536,
  MAX_QUOTA = 1048576;
const hash = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex');
let rootPromise: Promise<string> | undefined;
async function root() {
  return (rootPromise ??= (async () => {
    const folder = path.resolve(process.cwd(), '.local', 'private-files', 'learning');
    await mkdir(/* turbopackIgnore: true */ folder, { recursive: true, mode: 0o700 });
    if (process.platform === 'win32') {
      const { stdout } = await run('whoami.exe', ['/user', '/fo', 'csv', '/nh']);
      const sid = stdout.match(/S-1-5-[\d-]+/)?.[0];
      if (!sid) throw new AppError('PRIVATE_STORE_UNAVAILABLE', 503);
      await run('icacls.exe', [
        folder,
        '/inheritance:r',
        '/grant:r',
        `*${sid}:(OI)(CI)F`,
        '*S-1-5-18:(OI)(CI)F',
      ]);
    }
    return realpath(/* turbopackIgnore: true */ folder);
  })().catch((error) => {
    rootPromise = undefined;
    throw error;
  }));
}
async function objectPath(key: string) {
  if (!/^[a-f0-9]{64}$/.test(key)) throw new AppError('PRIVATE_STORE_UNAVAILABLE', 503);
  const base = await root(),
    file = path.join(base, key);
  try {
    if (path.dirname(await realpath(/* turbopackIgnore: true */ file)) !== base)
      throw new AppError('PRIVATE_STORE_UNAVAILABLE', 503);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }
  return file;
}
export interface PrivateLearningStore {
  put(key: string, bytes: Uint8Array): Promise<void>;
  read(key: string): Promise<Buffer>;
}
export const privateLearningStore: PrivateLearningStore = {
  async put(key, bytes) {
    const file = await objectPath(key);
    try {
      const f = await open(/* turbopackIgnore: true */ file, 'wx', 0o600);
      try {
        await f.writeFile(bytes);
      } finally {
        await f.close();
      }
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
      if (hash(await this.read(key)) !== hash(bytes))
        conflict('This upload operation key already contains different bytes.');
    }
  },
  async read(key) {
    const bytes = await readFile(/* turbopackIgnore: true */ await objectPath(key));
    if (bytes.length > MAX_BYTES) throw new AppError('PRIVATE_STORE_UNAVAILABLE', 503);
    return bytes;
  },
};
// Deliberately narrow synthetic text testing adapter, NOT a general antivirus engine.
// Arbitrary documents/binaries remain blocked until an institutional scanner is approved.
export const localTextScanner = {
  async scan(bytes: Uint8Array): Promise<boolean> {
    let text: string;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      return false;
    }
    return (
      text.startsWith('Synthetic ') &&
      !/[\x00-\x08\x0b\x0c\x0e-\x1f<>]/.test(text) &&
      !/EICAR|MALWARE-TEST|javascript:|data:text\/html/i.test(text)
    );
  },
};
export function validateFile(name: string, mime: string, size: number) {
  if (
    !/^[a-zA-Z0-9][a-zA-Z0-9._ -]{0,95}\.(txt|md)$/.test(name) ||
    name.includes('..') ||
    !['text/plain', 'text/markdown'].includes(mime) ||
    !size ||
    size > MAX_BYTES
  )
    throw new AppError(
      'FILE_NOT_ALLOWED',
      415,
      'Only synthetic UTF-8 .txt/.md files, text/plain or text/markdown, up to64KiB are allowed.',
    );
  if (
    (name.endsWith('.txt') && mime !== 'text/plain') ||
    (name.endsWith('.md') && !['text/plain', 'text/markdown'].includes(mime))
  )
    throw new AppError('FILE_NOT_ALLOWED', 415);
}
export async function uploadFile(
  context: Context,
  parentId: string,
  parentKind: 'Item' | 'Submission',
  name: string,
  mime: string,
  bytes: Uint8Array,
  key: string,
) {
  idSchema.parse(key);
  idSchema.parse(parentId);
  validateFile(name, mime, bytes.length);
  const db = await database(),
    a = await actor(context, db),
    p = await fileParent(context, parentId, parentKind, db, undefined, true);
  await rateLimit(`learning-upload:${a.user._id}`, 30, 60);
  const current = await db
    .collection<LearningFile>('learningFiles')
    .find({ schoolId: SCHOOL, ownerId: a.user._id })
    .toArray();
  const objectKey = hash(`${a.user._id}:${key}`),
    digest = hash(bytes);
  if (
    !current.some((f) => f.objectKey === objectKey) &&
    (current.length >= 50 || current.reduce((n, f) => n + f.bytes, 0) + bytes.length > MAX_QUOTA)
  )
    throw new AppError('FILE_QUOTA', 409, 'Synthetic retained-file quota reached.');
  // Filesystem and Mongo cannot share a transaction. Uncommitted objects stay private orphans;
  // a retry uses the same content-bound key. No orphan is served without committed metadata.
  await privateLearningStore.put(objectKey, bytes);
  return write(
    context,
    p.action,
    key,
    { parentId, parentKind, name, mime, digest },
    async (db, tx, by) => {
      await fileParent(context, parentId, parentKind, db, tx, true);
      const files = await db
        .collection<LearningFile>('learningFiles')
        .find({ schoolId: SCHOOL, ownerId: by }, { session: tx })
        .toArray();
      if (files.length >= 50 || files.reduce((n, f) => n + f.bytes, 0) + bytes.length > MAX_QUOTA)
        throw new AppError(
          'FILE_QUOTA',
          409,
          'Synthetic quota:50 retained files /1MiB per actor. Unlinking retains history and does not erase quota.',
        );
      const row: LearningFile = {
        _id: randomUUID(),
        schoolId: SCHOOL,
        version: 1,
        parentId,
        parentKind,
        ownerId: by,
        name,
        mime,
        bytes: bytes.length,
        digest,
        objectKey,
        attached: true,
        state: 'Quarantined',
        scan: 'Pending',
        createdAt: new Date(),
      };
      await db.collection<LearningFile>('learningFiles').insertOne(row, { session: tx });
      await change(db, tx, by, row._id, 'Quarantine synthetic private attachment', null, {
        ...row,
        objectKey: undefined,
      });
      return { id: row._id, version: 1 };
    },
    async (db, tx) => (await fileParent(context, parentId, parentKind, db, tx, true)).resource,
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
  const v = fileActionInput.parse(raw),
    db = await database(),
    file = await db
      .collection<LearningFile>('learningFiles')
      .findOne({ _id: id, schoolId: SCHOOL });
  if (!file) throw new AppError('NOT_FOUND', 404);
  const a = await actor(context, db),
    p = await fileParent(context, file.parentId, file.parentKind, db, undefined, true);
  if (a.user._id !== file.ownerId) throw new AppError('FORBIDDEN', 403);
  let scan: LearningFile['scan'] = 'Pending';
  if (!unlink) {
    try {
      const bytes = await privateLearningStore.read(file.objectKey);
      scan =
        hash(bytes) === file.digest && (await localTextScanner.scan(bytes)) ? 'Passed' : 'Rejected';
    } catch {
      scan = 'Unavailable';
    }
  }
  return write(
    context,
    p.action,
    key,
    { id, ...v, unlink },
    async (db, tx, by) => {
      const old = await db
        .collection<LearningFile>('learningFiles')
        .findOne({ _id: id, schoolId: SCHOOL }, { session: tx });
      if (!old || old.ownerId !== by || old.version !== v.version || !old.attached)
        conflict('File revision changed. Reload.');
      await fileParent(context, old.parentId, old.parentKind, db, tx, true);
      const next: LearningFile = {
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
        .collection<LearningFile>('learningFiles')
        .replaceOne({ _id: id, version: v.version }, next, { session: tx });
      await change(
        db,
        tx,
        by,
        id,
        unlink ? 'Unlink retained private attachment' : 'Run local synthetic text scan',
        { state: old.state, scan: old.scan, attached: old.attached },
        { state: next.state, scan: next.scan, attached: next.attached },
      );
      return { id, version: next.version, state: next.state, scan: next.scan };
    },
    async (db, tx) =>
      (await fileParent(context, file.parentId, file.parentKind, db, tx, true)).resource,
  );
}
export async function downloadFile(context: Context, id: string) {
  idSchema.parse(id);
  const db = await database(),
    file = await db
      .collection<LearningFile>('learningFiles')
      .findOne({ _id: id, schoolId: SCHOOL, attached: true, state: 'Clean', scan: 'Passed' });
  if (!file) throw new AppError('NOT_FOUND', 404);
  await fileParent(context, file.parentId, file.parentKind, db);
  const bytes = await privateLearningStore.read(file.objectKey);
  await finishPrivateRead(
    context,
    db,
    'learningFiles',
    file,
    bytes,
    { parentId: file.parentId, parentKind: file.parentKind },
    () => fileParent(context, file.parentId, file.parentKind, db),
  );
  return { bytes, name: file.name.replace(/[^a-zA-Z0-9._ -]/g, '_'), mime: file.mime };
}
export async function fileBytes(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new AppError('INVALID_INPUT', 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw new AppError('BODY_TOO_LARGE', 413);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
