import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { env } from '../env';
function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scryptCallback(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  );
}
export function digest(value: string) {
  return createHmac('sha256', env().SESSION_SECRET).update(value).digest('hex');
}
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const derived = await derive(password, salt);
  return `scrypt:${salt}:${derived.toString('hex')}`;
}
export async function verifyPassword(password: string, encoded: string) {
  const [kind, salt, key] = encoded.split(':');
  if (kind !== 'scrypt' || !salt || !/^[a-f0-9]{128}$/.test(key ?? '')) return false;
  const derived = await derive(password, salt);
  return timingSafeEqual(Buffer.from(key, 'hex'), derived);
}

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32(bytes: Uint8Array): string {
  let bits = 0,
    value = 0,
    output = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += B32[(value << (5 - bits)) & 31];
  return output;
}

export function fromBase32(str: string): Buffer {
  let bits = 0,
    value = 0;
  const out: number[] = [];
  for (const c of str.toUpperCase()) {
    const val = B32.indexOf(c);
    if (val === -1) continue;
    value = (value << 5) | val;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function newMfaSecret(bytes = 20): string {
  return base32(randomBytes(bytes));
}

export function totp(secret: string, step = Math.floor(Date.now() / 30000), digits = 6): string {
  const key = fromBase32(secret);
  const counter = Buffer.alloc(8);
  counter.writeBigInt64BE(BigInt(step));
  const hmac = createHmac('sha1', key).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits;
  return code.toString().padStart(digits, '0');
}

export function verifyTotp(secret: string, code: string, window = 1): number | null {
  const clean = code.trim();
  if (!/^\d{6}$/.test(clean)) return null;
  const current = Math.floor(Date.now() / 30000);
  for (let offset = -window; offset <= window; offset++) {
    const step = current + offset;
    if (step < 0) continue;
    if (totp(secret, step) === clean) return step;
  }
  return null;
}
