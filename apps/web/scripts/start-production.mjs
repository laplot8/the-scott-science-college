import { cpSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { config } from 'dotenv';
config({ path: resolve('.env.local'), quiet: true });
process.env.HOSTNAME ??= '127.0.0.1';
process.env.PORT ??= '3000';
process.env.MEDIA_ROOT = resolve(process.env.MEDIA_ROOT ?? '.local/media');
const directory = process.env.SCOTT_BUILD_DIR ?? '.next';
if (!['.next', '.next-engineering'].includes(directory))
  throw new Error('Unsupported build directory.');
const root = resolve(directory, 'standalone/apps/web');
cpSync(resolve(directory, 'static'), resolve(root, directory, 'static'), { recursive: true });
if (existsSync('public')) cpSync(resolve('public'), resolve(root, 'public'), { recursive: true });
await import(pathToFileURL(resolve(root, 'server.js')).href);
