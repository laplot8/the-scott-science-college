import 'server-only';
import { readFile, stat, realpath } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { cache } from 'react';
import { Types } from 'mongoose';
import { AssetRecord } from '@/models';
import { mediaStorageRoot } from '@/lib/media/storage';
export type ApprovedImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
  credit?: string;
  blurDataURL?: string;
};
export type ApprovedVideo = {
  src: string;
  label: string;
  width: number;
  height: number;
  credit?: string;
  hasAudio: boolean;
};
const approvedAsset = cache(async (id: string) => {
  if (!Types.ObjectId.isValid(id)) return null;
  const record = await AssetRecord.findOne({
    _id: id,
    rightsStatus: 'approved',
    approvedBy: { $type: 'objectId' },
    $or: [{ consentRequired: false }, { consentApproved: true }],
  }).lean();
  if (
    !record?.filename ||
    !/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|avif|mp4|webm|vtt)$/.test(record.filename) ||
    !/^[a-f0-9]{64}$/.test(record.sha256 ?? '') ||
    (record.attributionRequired && !record.credit?.trim())
  )
    return null;
  try {
    // Media bytes stay outside public/. Only the approval-checked route serves them.
    const root = await realpath(mediaStorageRoot());
    const path = await realpath(join(root, record.filename));
    if (!path.startsWith(root + sep)) return null;
    const info = await stat(path);
    if (!info.isFile() || info.size < 1 || info.size > 50 * 1024 * 1024) return null;
    const bytes = await readFile(path);
    if (
      !bytes.length ||
      bytes.length > 50 * 1024 * 1024 ||
      createHash('sha256').update(bytes).digest('hex') !== record.sha256
    )
      return null;
    const ext = record.filename.split('.').at(-1);
    const valid =
      ext === 'png'
        ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        : ext === 'jpg' || ext === 'jpeg'
          ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
          : ext === 'webp'
            ? bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
            : ext === 'avif' || ext === 'mp4'
              ? bytes.toString('ascii', 4, 8) === 'ftyp'
              : ext === 'webm'
                ? bytes.subarray(0, 4).equals(Buffer.from([26, 69, 223, 163]))
                : bytes
                    .toString('utf8')
                    .replace(/^\uFEFF/, '')
                    .startsWith('WEBVTT');
    return valid ? record : null;
  } catch {
    return null;
  }
});
function identifier(id: unknown) {
  return typeof id === 'string' || id instanceof Types.ObjectId ? String(id) : '';
}
function dimensions(record: { width?: number | null; height?: number | null }) {
  return (
    Number.isInteger(record.width) &&
    Number.isInteger(record.height) &&
    !!record.width &&
    !!record.height &&
    record.width > 0 &&
    record.height > 0 &&
    record.width <= 20000 &&
    record.height <= 20000
  );
}
export async function approvedImage(id: unknown): Promise<ApprovedImage | undefined> {
  const record = await approvedAsset(identifier(id));
  if (
    !record ||
    record.mediaKind !== 'image' ||
    !/\.(jpg|jpeg|png|webp|avif)$/.test(record.filename!) ||
    !dimensions(record) ||
    !record.alt?.trim()
  )
    return undefined;
  return {
    src: `/api/media/${record._id}`,
    width: record.width!,
    height: record.height!,
    alt: record.alt,
    credit: record.credit?.trim() || undefined,
    blurDataURL: /^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/=]{1,4000}$/.test(
      record.blurDataURL ?? '',
    )
      ? record.blurDataURL!
      : undefined,
  };
}
export async function approvedVideo(id: unknown): Promise<ApprovedVideo | undefined> {
  const record = await approvedAsset(identifier(id));
  if (
    !record ||
    record.mediaKind !== 'video' ||
    !/\.(mp4|webm)$/.test(record.filename!) ||
    !dimensions(record) ||
    !record.alt?.trim()
  )
    return undefined;
  return {
    src: `/api/media/${record._id}`,
    width: record.width!,
    height: record.height!,
    label: record.alt,
    credit: record.credit?.trim() || undefined,
    hasAudio: record.hasAudio !== false,
  };
}
export async function approvedCaptions(id: unknown) {
  const record = await approvedAsset(identifier(id));
  return record?.mediaKind === 'captions' && record.filename?.endsWith('.vtt')
    ? `/api/media/${record._id}`
    : undefined;
}
export async function approvedMediaFile(id: string) {
  const record = await approvedAsset(id);
  if (!record || !['image', 'video', 'captions'].includes(record.mediaKind ?? '')) return null;
  if (record.mediaKind === 'image' && !(await approvedImage(id))) return null;
  if (record.mediaKind === 'video' && !(await approvedVideo(id))) return null;
  if (record.mediaKind === 'captions' && !(await approvedCaptions(id))) return null;
  const root = await realpath(mediaStorageRoot());
  const path = await realpath(join(root, record.filename!));
  if (!path.startsWith(root + sep)) return null;
  const bytes = await readFile(path);
  if (
    bytes.length > 50 * 1024 * 1024 ||
    createHash('sha256').update(bytes).digest('hex') !== record.sha256
  )
    return null;
  return { record, bytes };
}
