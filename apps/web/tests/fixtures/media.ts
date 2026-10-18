import { deflateSync } from 'node:zlib';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
function crc32(bytes: Buffer) {
  let value = 0xffffffff;
  for (const byte of bytes) {
    value ^= byte;
    for (let n = 0; n < 8; n++) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
  }
  return (value ^ 0xffffffff) >>> 0;
}
function chunk(type: string, bytes: Buffer) {
  const body = Buffer.concat([Buffer.from(type), bytes]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(bytes.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}
// Code-generated color geometry for tests only; never a college/student photograph.
export function geometryPng(width: number, height: number, seed: number) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  const rows = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const index = y * (width * 3 + 1) + 1 + x * 3;
      const band = (x + y + seed * 50) % 240 < 80;
      rows[index] = band ? (25 + seed * 11) % 180 : 225;
      rows[index + 1] = band ? (90 + seed * 7) % 190 : 231;
      rows[index + 2] = band ? (130 + seed * 13) % 210 : 234;
    }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
export async function localImageFixture(seed: number, width = 960, height = 640) {
  const bytes = geometryPng(width, height, seed);
  const filename = `test-fixture-${randomUUID()}.png`;
  const root = resolve('.local/media');
  await mkdir(root, { recursive: true });
  await writeFile(resolve(root, filename), bytes);
  return {
    sourceUrl: 'https://example.test/synthetic-geometry',
    filename,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    width,
    height,
    mediaKind: 'image' as const,
    alt: `Synthetic geometry tile ${seed}`,
    credit: 'Code-generated synthetic test fixture',
    attributionRequired: true,
    blurDataURL: `data:image/png;base64,${geometryPng(4, 4, seed).toString('base64')}`,
  };
}
