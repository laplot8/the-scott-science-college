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
