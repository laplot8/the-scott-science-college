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
