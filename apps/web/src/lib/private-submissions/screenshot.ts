import 'server-only';
import { createHash } from 'node:crypto';
import { crc32, inflateSync } from 'node:zlib';
import { AppError } from '@/lib/errors';
import { scanBytes } from './uploads';
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const invalid = () =>
  new AppError(
    'UNSUPPORTED_UPLOAD',
    422,
    'Use a non-interlaced RGB/RGBA PNG screenshot up to 3 MB and 8 million pixels.',
  );
function chunk(name: string, data: Buffer) {
  const type = Buffer.from(name),
    header = Buffer.alloc(4),
    checksum = Buffer.alloc(4);
  header.writeUInt32BE(data.length);
  checksum.writeUInt32BE(crc32(Buffer.concat([type, data])));
  return Buffer.concat([header, type, data, checksum]);
}
// Decode and bound PNG scanlines, validate every CRC and filter, then strip all metadata.
// SVG, GIF, JPEG, animated PNG, palettes, unknown critical chunks and trailing data fail closed.
export function sanitizePng(bytes: Buffer) {
  try {
    if (bytes.length > 3 * 1024 * 1024 || !bytes.subarray(0, 8).equals(signature)) throw invalid();
    let cursor = 8,
      header: Buffer | undefined,
      ended = false,
      idatEnded = false,
      width = 0,
      height = 0,
      channels = 0;
    const packed: Buffer[] = [];
    while (cursor + 12 <= bytes.length) {
      const length = bytes.readUInt32BE(cursor),
        name = bytes.toString('ascii', cursor + 4, cursor + 8),
        end = cursor + 12 + length;
      if (end > bytes.length || !/^[a-zA-Z]{4}$/.test(name)) throw invalid();
      const data = bytes.subarray(cursor + 8, cursor + 8 + length);
      if (
        crc32(bytes.subarray(cursor + 4, cursor + 8 + length)) !==
        bytes.readUInt32BE(cursor + 8 + length)
      )
        throw invalid();
      if (!header && name !== 'IHDR') throw invalid();
      if (name === 'IHDR') {
        if (header || length !== 13) throw invalid();
        header = Buffer.from(data);
        width = data.readUInt32BE(0);
        height = data.readUInt32BE(4);
        channels = data[9] === 6 ? 4 : data[9] === 2 ? 3 : 0;
        if (
          !width ||
          !height ||
          width > 6000 ||
          height > 6000 ||
          width * height > 8000000 ||
          data[8] !== 8 ||
          !channels ||
          data[10] ||
          data[11] ||
          data[12]
        )
          throw invalid();
      } else if (name === 'IDAT') {
        if (idatEnded) throw invalid();
        packed.push(data);
      } else if (name === 'IEND') {
        if (length || !packed.length || end !== bytes.length) throw invalid();
        ended = true;
        cursor = end;
        break;
      } else {
        if (packed.length) idatEnded = true;
        if (name[0] === name[0].toUpperCase() || ['acTL', 'fcTL', 'fdAT'].includes(name))
          throw invalid();
      }
      cursor = end;
    }
    if (!ended || !header || cursor !== bytes.length) throw invalid();
    const stride = width * channels + 1,
      raw = inflateSync(Buffer.concat(packed), { maxOutputLength: stride * height });
    if (raw.length !== stride * height) throw invalid();
    for (let row = 0; row < height; row++) if (raw[row * stride] > 4) throw invalid();
    return Buffer.concat([
      signature,
      chunk('IHDR', header),
      chunk('IDAT', Buffer.concat(packed)),
      chunk('IEND', Buffer.alloc(0)),
    ]);
  } catch {
    throw invalid();
  }
}
export async function screenshotUpload(file: File | undefined) {
  if (!file) return undefined;
  if (file.size > 3 * 1024 * 1024)
    throw new AppError('PAYLOAD_TOO_LARGE', 413, 'Screenshot must be no larger than 3 MB.');
  if (!/\.png$/i.test(file.name) || file.type !== 'image/png') throw invalid();
  const bytes = sanitizePng(Buffer.from(await file.arrayBuffer())),
    scan = await scanBytes(bytes);
  return {
    bytes,
    mime: 'image/png',
    sha256: createHash('sha256').update(bytes).digest('hex'),
    scan,
  };
}
