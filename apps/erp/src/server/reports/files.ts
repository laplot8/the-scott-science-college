import 'server-only';
import { mkdir, writeFile, readFile, realpath, lstat, unlink, readdir } from 'node:fs/promises';
import { resolve, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { config } from '../config';
import { AppError } from '../http';
export const bytesHash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
export function reportRoot() {
  return resolve(process.cwd(), config().ERP_FILE_ROOT, 'reports', config().ERP_DATABASE_NAME);
}
async function verifiedRoot(root: string) {
  const actual = await realpath(root);
  if (actual.toLowerCase() !== root.toLowerCase()) throw new AppError('REPORT_ROOT_REFUSED', 404);
  return actual;
}
function inside(root: string, target: string) {
  const r = relative(root, target);
  if (!r || r.startsWith('..') || r.split(sep).includes('..') || resolve(root, r) !== target)
    throw new AppError('REPORT_PATH_REFUSED', 404);
}
function target(key: string) {
  if (!/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(pdf|zip)$/.test(key))
    throw new AppError('REPORT_PATH_REFUSED', 404);
  const [job, file] = key.split('/');
  z.uuid().parse(job);
  z.uuid().parse(file.split('.')[0]);
  const root = reportRoot(),
    path = resolve(root, ...key.split('/'));
  inside(root, path);
  return { root, path };
}
export async function storeArtifact(key: string, bytes: Uint8Array) {
  if (bytes.byteLength > 25 * 1024 * 1024) throw new AppError('REPORT_ARTIFACT_TOO_LARGE', 413);
  const { root, path } = target(key),
    parent = resolve(path, '..');
  await mkdir(root, { recursive: true });
  await mkdir(parent, { recursive: true });
  const actualRoot = await verifiedRoot(root),
    actualParent = await realpath(parent);
  inside(actualRoot, actualParent);
  if ((await lstat(parent)).isSymbolicLink()) throw new AppError('REPORT_PATH_REFUSED', 404);
  await writeFile(path, bytes, { flag: 'wx', mode: 0o600 });
  return { hash: bytesHash(bytes), bytes: bytes.byteLength };
}
export async function readArtifact(key: string, hash: string, size: number) {
  const { root, path } = target(key);
  try {
    const actualRoot = await verifiedRoot(root),
      actual = await realpath(path);
    inside(actualRoot, actual);
    const info = await lstat(path);
    if (
      info.isSymbolicLink() ||
      !info.isFile() ||
      info.size !== size ||
      info.size > 25 * 1024 * 1024
    )
      throw new Error('INVALID');
    const bytes = await readFile(path);
    if (bytesHash(bytes) !== hash) throw new Error('INVALID');
    return bytes;
  } catch {
    throw new AppError(
      'REPORT_FILE_UNAVAILABLE',
      410,
      'The generated file is unavailable or its integrity check failed. Create a fresh authorized report.',
    );
  }
}
// Only generated report objects inside the exact UUID job folder may expire; source records stay.
export async function removeGeneratedJobFiles(jobId: string) {
  z.uuid().parse(jobId);
  const root = reportRoot(),
    folder = resolve(root, jobId);
  inside(root, folder);
  let names: string[];
  try {
    const actualRoot = await verifiedRoot(root),
      actualFolder = await realpath(folder);
    inside(actualRoot, actualFolder);
    if ((await lstat(folder)).isSymbolicLink()) throw new Error('SYMLINK');
    names = await readdir(folder);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return;
    throw e;
  }
  for (const name of names) {
    if (!/^[a-f0-9-]{36}\.(pdf|zip)$/.test(name)) throw new Error('UNEXPECTED_REPORT_OBJECT');
    const { path } = target(`${jobId}/${name}`);
    if ((await lstat(path)).isSymbolicLink()) throw new Error('REPORT_SYMLINK');
    await unlink(path);
  }
}
export async function removeGeneratedObject(key: string) {
  const { root, path } = target(key);
  try {
    inside(await verifiedRoot(root), await realpath(path));
    if ((await lstat(path)).isSymbolicLink()) throw new Error('REPORT_SYMLINK');
    await unlink(path);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }
}
