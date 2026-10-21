import 'server-only';
import { randomUUID, createHash } from 'node:crypto';
import type { Store } from './registry/store';
import { SCHOOL, type Context } from './identity/types';
import { actor } from './identity/policy';
import { AppError } from './http';
import { audit } from './platform';
// File I/O is outside MongoDB transactions. Never return bytes using only the
// authority/attachment state observed before that potentially slow operation.
export async function finishPrivateRead(
  context: Context,
  db: Store,
  collection: 'learningFiles' | 'communicationFiles' | 'expenseFiles',
  file: { _id: string; version: number; objectKey: string; digest: string; bytes: number },
  bytes: Buffer,
  binding: Record<string, string>,
  guard: () => Promise<unknown>,
) {
  if (
    bytes.length !== file.bytes ||
    createHash('sha256').update(bytes).digest('hex') !== file.digest
  )
    throw new AppError('FILE_INTEGRITY', 503);
  const current = await db.collection<{ _id: string }>(collection).findOne({
    _id: file._id,
    schoolId: SCHOOL,
    version: file.version,
    objectKey: file.objectKey,
    digest: file.digest,
    bytes: file.bytes,
    attached: true,
    state: 'Clean',
    scan: 'Passed',
    ...binding,
  });
  if (!current) throw new AppError('NOT_FOUND', 404);
  await guard();
  const a = await actor(context, db);
  await audit(db, {
    actorId: a.user._id,
    action: 'private.attachment.read',
    resourceId: file._id,
    requestId: randomUUID(),
    outcome: 'allowed',
  });
}
