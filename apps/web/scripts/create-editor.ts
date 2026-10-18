import './environment';
import { z } from 'zod';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { connectDb } from '../src/lib/db/connection';
import { EditorialUser } from '../src/models';
import { hashPassword } from '../src/lib/auth/crypto';
const rl = createInterface({ input: stdin, output: stdout });
const email = z.email().parse(process.env.EDITOR_EMAIL ?? (await rl.question('Editorial email: ')));
const displayName = z
  .string()
  .min(1)
  .max(100)
  .parse(process.env.EDITOR_NAME ?? (await rl.question('Display name: ')));
const role = z
  .enum(['WebsiteAdmin', 'WebsiteEditor', 'Admin', 'Editor'])
  .parse(process.env.EDITOR_ROLE ?? (await rl.question('Role (WebsiteAdmin/WebsiteEditor): ')));
rl.close();
// Password must be supplied through the environment of this process, never a command argument.
const password = z.string().min(14).max(128).parse(process.env.EDITOR_PASSWORD);
const db = await connectDb();
try {
  if (await EditorialUser.exists({ email: email.toLowerCase() }))
    throw new Error('Account already exists; no credential was changed.');
  await EditorialUser.create({
    email: email.toLowerCase(),
    displayName,
    role,
    passwordHash: await hashPassword(password),
  });
  console.log('Editorial account created. Password was not logged.');
} finally {
  await db.disconnect();
}
