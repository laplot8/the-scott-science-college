import 'server-only';
import { createHash } from 'node:crypto';
import { inflateRawSync, crc32 } from 'node:zlib';
import { createConnection } from 'node:net';
import { AppError } from '@/lib/errors';
import { env } from '@/lib/env';
import { requireOrigin } from '@/lib/http';
const maxFile = 3 * 1024 * 1024;
const invalid = () =>
  new AppError(
    'UNSUPPORTED_UPLOAD',
    422,
    'Use a valid, unencrypted PDF or DOCX resume up to 3 MB, without scripts, macros or embedded files.',
  );
export async function multipart(request: Request) {
  requireOrigin(request);
  if (!request.headers.get('content-type')?.startsWith('multipart/form-data;'))
    throw new AppError('VALIDATION_ERROR', 415, 'Use multipart/form-data.');
  const max = maxFile + 65536;
  if (Number(request.headers.get('content-length') ?? 0) > max)
    throw new AppError('PAYLOAD_TOO_LARGE', 413, 'Upload is too large.');
  const reader = request.body?.getReader();
  if (!reader) throw new AppError('VALIDATION_ERROR', 400, 'Form data is required.');
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > max) {
      await reader.cancel();
      throw new AppError('PAYLOAD_TOO_LARGE', 413, 'Upload is too large.');
    }
    chunks.push(value);
  }
  let form: FormData;
  try {
    form = await new Response(Buffer.concat(chunks), {
      headers: { 'Content-Type': request.headers.get('content-type')! },
    }).formData();
  } catch {
    throw new AppError('VALIDATION_ERROR', 400, 'Invalid form data.');
  }
  const fields: Record<string, unknown> = {};
  let file: File | undefined;
  for (const [key, value] of form) {
    if (key in fields || (key === 'file' && file))
      throw new AppError('VALIDATION_ERROR', 422, 'Duplicate form fields are not allowed.');
    if (key === 'file' && value instanceof File) {
      if (value.size) file = value;
    } else fields[key] = value;
  }
  fields.consent = fields.consent === 'true';
  return { fields, file };
}
// Bounded ZIP parsing: central/local agreement, CRC, safe names, no encryption/ZIP64,
// and a strict OOXML allowlist. A PK header alone is never a DOCX signature check.
export function validateDocx(bytes: Buffer) {
  try {
    const end = bytes.length - 22;
    if (
      end < 0 ||
      bytes.readUInt32LE(end) !== 0x06054b50 ||
      bytes.readUInt16LE(end + 20) ||
      bytes.readUInt32LE(end + 4)
    )
      throw invalid();
    const count = bytes.readUInt16LE(end + 10),
      start = bytes.readUInt32LE(end + 16),
      size = bytes.readUInt32LE(end + 12);
    if (!count || count > 150 || bytes.readUInt16LE(end + 8) !== count || start + size !== end)
      throw invalid();
    let cursor = start,
      total = 0;
    const entries = new Map<string, string>();
    for (let i = 0; i < count; i++) {
      if (bytes.readUInt32LE(cursor) !== 0x02014b50) throw invalid();
      const flags = bytes.readUInt16LE(cursor + 8),
        method = bytes.readUInt16LE(cursor + 10),
        crc = bytes.readUInt32LE(cursor + 16),
        packed = bytes.readUInt32LE(cursor + 20),
        unpacked = bytes.readUInt32LE(cursor + 24),
        n = bytes.readUInt16LE(cursor + 28),
        extra = bytes.readUInt16LE(cursor + 30),
        comment = bytes.readUInt16LE(cursor + 32),
        offset = bytes.readUInt32LE(cursor + 42);
      const name = bytes.toString('utf8', cursor + 46, cursor + 46 + n);
      if (
        flags & ~0x808 ||
        ![0, 8].includes(method) ||
        unpacked > 8 * 1024 * 1024 ||
        (total += unpacked) > 12 * 1024 * 1024 ||
        entries.has(name) ||
        !/^(?:\[Content_Types\]\.xml|_rels\/\.rels|docProps\/[a-zA-Z]+\.xml|word\/(?:[a-zA-Z0-9_-]+\.xml|_rels\/[a-zA-Z0-9_.-]+\.rels|theme\/[a-zA-Z0-9_-]+\.xml|media\/[a-zA-Z0-9_-]+\.(?:png|jpe?g)))$/.test(
          name,
        )
      )
        throw invalid();
      if (
        bytes.readUInt32LE(offset) !== 0x04034b50 ||
        bytes.readUInt16LE(offset + 6) !== flags ||
        bytes.readUInt16LE(offset + 8) !== method
      )
        throw invalid();
      const localName = bytes.readUInt16LE(offset + 26),
        localExtra = bytes.readUInt16LE(offset + 28),
        dataStart = offset + 30 + localName + localExtra;
      if (
        bytes.toString('utf8', offset + 30, offset + 30 + localName) !== name ||
        dataStart + packed > start
      )
        throw invalid();
      const raw = bytes.subarray(dataStart, dataStart + packed),
        data = method === 8 ? inflateRawSync(raw, { maxOutputLength: 8 * 1024 * 1024 }) : raw;
      if (data.length !== unpacked || crc32(data) !== crc) throw invalid();
      const text = /\.(xml|rels)$/.test(name) ? data.toString('utf8') : '';
      if (
        /<!DOCTYPE|<!ENTITY|TargetMode\s*=\s*["']External|macroEnabled|vbaProject|oleObject|altChunk|attachedTemplate|EICAR-STANDARD-ANTIVIRUS-TEST-FILE/i.test(
          text,
        )
      )
        throw invalid();
      entries.set(name, text);
      cursor += 46 + n + extra + comment;
    }
    if (
      cursor !== end ||
      !entries
        .get('[Content_Types].xml')
        ?.includes(
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml',
        ) ||
      !entries.get('word/document.xml')?.includes('wordprocessingml/2006/main') ||
      !entries.has('_rels/.rels')
    )
      throw invalid();
  } catch {
    throw invalid();
  }
}
export async function scanBytes(
  bytes: Buffer,
  config: Pick<
    ReturnType<typeof env>,
    'CLAMAV_HOST' | 'CLAMAV_PORT' | 'NODE_ENV' | 'APP_URL'
  > = env(),
) {
  if (bytes.includes(Buffer.from('EICAR-STANDARD-ANTIVIRUS-TEST-FILE'))) throw invalid();
  if (!config.CLAMAV_HOST) {
    if (
      config.NODE_ENV === 'production' ||
      !['localhost', '127.0.0.1'].includes(new URL(config.APP_URL).hostname)
    )
      throw new AppError(
        'VERIFICATION_REQUIRED',
        503,
        'Upload scanning is unavailable. Please try again later.',
      );
    return 'local-structural-only';
  }
  return new Promise<string>((resolve, reject) => {
    const socket = createConnection({ host: config.CLAMAV_HOST, port: config.CLAMAV_PORT });
    let response = '',
      settled = false;
    const finish = (error?: AppError) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (error) reject(error);
      else resolve('clamav');
    };
    const unavailable = () =>
      finish(
        new AppError(
          'VERIFICATION_REQUIRED',
          503,
          'Upload scanning is unavailable. Please try again later.',
        ),
      );
    const handleResponse = () => {
      if (response === 'stream: OK\0') finish();
      else if (/^stream: .+ FOUND\0$/.test(response)) finish(invalid());
      else unavailable();
    };
    socket.setTimeout(10000, unavailable);
    socket.on('error', unavailable);
    socket.on('end', () => {
      if (response) handleResponse();
      else unavailable();
    });
    socket.on('connect', () => {
      const length = Buffer.alloc(4);
      length.writeUInt32BE(bytes.length);
      socket.write(Buffer.concat([Buffer.from('zINSTREAM\0'), length, bytes, Buffer.alloc(4)]));
    });
    socket.on('data', (data) => {
      response += data.toString('utf8');
      if (response.length > 4096) return unavailable();
      if (!response.includes('\0')) return;
      handleResponse();
    });
  });
}
export async function resumeUpload(file: File | undefined) {
  if (file && file.size > maxFile)
    throw new AppError('PAYLOAD_TOO_LARGE', 413, 'Resume must be no larger than 3 MB.');
  if (!file || file.size < 40) throw invalid();
  const bytes = Buffer.from(await file.arrayBuffer());
  let mime: string;
  if (/\.pdf$/i.test(file.name) && file.type === 'application/pdf') {
    const text = bytes
      .toString('latin1')
      .replace(/#([a-f0-9]{2})/gi, (_, n: string) => String.fromCharCode(parseInt(n, 16)));
    if (
      !/^%PDF-1\.[0-7][\r\n]/.test(text) ||
      !/%%EOF\s*$/.test(text) ||
      !/\/Type\s*\/Catalog/.test(text) ||
      /\/(?:JavaScript|JS|Launch|EmbeddedFile|Filespec|OpenAction|AA|RichMedia|XFA|Encrypt)\b/.test(
        text,
      )
    )
      throw invalid();
    mime = 'application/pdf';
  } else if (
    /\.docx$/i.test(file.name) &&
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    validateDocx(bytes);
    mime = file.type;
  } else throw invalid();
  const scan = await scanBytes(bytes);
  return { bytes, mime, sha256: createHash('sha256').update(bytes).digest('hex'), scan };
}
