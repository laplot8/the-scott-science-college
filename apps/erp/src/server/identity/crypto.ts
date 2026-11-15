import 'server-only';
import {
  randomBytes,
  scrypt,
  timingSafeEqual,
  createHmac,
  hkdfSync,
  createCipheriv,
  createDecipheriv,
} from 'node:crypto';
import { config } from '../config';
export const opaqueToken = () => randomBytes(48).toString('hex');
export function digest(value: string) {
  const c = config();
  return createHmac('sha256', c.ERP_SESSION_SECRET)
    .update(`${c.ERP_DATABASE_NAME}:${value}`)
    .digest('hex');
}
export function equal(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
const derive = (password: string, salt: string) =>
  new Promise<Buffer>((ok, fail) =>
    scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }, (err, key) =>
      err ? fail(err) : ok(key),
    ),
  );
export async function hashPassword(password: string) {
  const salt = randomBytes(24).toString('hex');
  return `scrypt$131072$8$1$${salt}$${(await derive(password, salt)).toString('hex')}`;
}
export const DUMMY_HASH = `scrypt$131072$8$1$${'0'.repeat(48)}$${'0'.repeat(128)}`;
export async function verifyPassword(password: string, encoded: string) {
  const p = encoded.split('$');
  if (
    p.length !== 6 ||
    p[0] !== 'scrypt' ||
    p[1] !== '131072' ||
    p[2] !== '8' ||
    p[3] !== '1' ||
    !/^[a-f0-9]{48}$/.test(p[4]) ||
    !/^[a-f0-9]{128}$/.test(p[5])
  )
    return false;
  return equal((await derive(password, p[4])).toString('hex'), p[5]);
}
function encryptionKey() {
  const c = config();
  return Buffer.from(
    hkdfSync(
      'sha256',
      Buffer.from(c.ERP_SESSION_SECRET, 'hex'),
      Buffer.from(c.ERP_DATABASE_NAME),
      Buffer.from('erp-identity-encryption-v1'),
      32,
    ),
  );
}
export function encrypt(value: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64url')).join('.');
}
export function decrypt(value: string) {
  const [iv, tag, data] = value.split('.').map((v) => Buffer.from(v, 'base64url'));
  const cipher = createDecipheriv('aes-256-gcm', encryptionKey(), iv);
  cipher.setAuthTag(tag);
  return Buffer.concat([cipher.update(data), cipher.final()]).toString('utf8');
}
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(bytes: Buffer) {
  let bits = 0,
    value = 0,
    result = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      result += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits) result += alphabet[(value << (5 - bits)) & 31];
  return result;
}
function fromBase32(value: string) {
  let bits = 0,
    n = 0;
  const result: number[] = [];
  for (const c of value.toUpperCase()) {
    const p = alphabet.indexOf(c);
    if (p < 0) throw new Error('INVALID_MFA_SECRET');
    n = (n << 5) | p;
    bits += 5;
    if (bits >= 8) {
      result.push((n >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(result);
}
export const newMfaSecret = () => base32(randomBytes(20));
export function totp(secret: string, at = Date.now(), digits = 6) {
  const counter = Math.floor(at / 30000),
    msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = createHmac('sha1', fromBase32(secret)).update(msg).digest(),
    offset = h[h.length - 1] & 15;
  return String((h.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits).padStart(digits, '0');
}
export function validCounter(secret: string, code: string, at = Date.now()) {
  if (!/^\d{6}$/.test(code)) return null;
  for (const offset of [-1, 0, 1]) {
    const time = at + offset * 30000;
    if (equal(totp(secret, time), code)) return Math.floor(time / 30000);
  }
  return null;
}
