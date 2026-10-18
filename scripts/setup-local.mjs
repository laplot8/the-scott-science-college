import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
const file = new URL('../apps/web/.env.local', import.meta.url);
try {
  await readFile(file);
  console.log('Existing local environment preserved.');
} catch {
  const sample = await readFile(new URL('../apps/web/.env.example', import.meta.url), 'utf8');
  await writeFile(
    file,
    sample.replace('SESSION_SECRET=\n', `SESSION_SECRET=${randomBytes(48).toString('hex')}\n`),
  );
  console.log('Created ignored apps/web/.env.local with a private random secret.');
}
