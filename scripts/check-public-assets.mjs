import { readFile, readdir, mkdir, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

const manifest = JSON.parse(await readFile('content/source-manifest.json', 'utf8'));
const approved = manifest.assets.filter((asset) => asset.rightsStatus === 'approved');
const expected = new Set(approved.map((asset) => asset.filename));
const bundled = await readdir('content/public-assets');
if (bundled.some((filename) => !expected.has(filename)))
  throw new Error('Unapproved or unexpected public asset in source bundle.');
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
for (const asset of approved) {
  if (!/^scott-[a-f0-9]{16}\.(png|webp)$/.test(asset.filename))
    throw new Error('Invalid approved asset filename.');
  const source = resolve('content/public-assets', asset.filename);
  const bytes = await readFile(source);
  if (hash(bytes) !== asset.sha256) throw new Error('Approved asset hash mismatch.');
  if (process.argv.includes('--restore')) {
    const target = resolve('apps/web/.local/media', asset.filename);
    await mkdir(resolve('apps/web/.local/media'), { recursive: true });
    try {
      if (hash(await readFile(target)) !== asset.sha256)
        throw new Error('Existing media differs; refusing to overwrite.');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await copyFile(source, target, 1); // COPYFILE_EXCL: preserve an existing file.
    }
  }
}
const placeholder = JSON.parse(await readFile('content/interface-assets.json', 'utf8')).assets[0];
if (hash(await readFile(placeholder.storage)) !== placeholder.sha256)
  throw new Error('Interface placeholder hash mismatch.');
console.log(
  `Verified ${approved.length} approved public media files and the interface placeholder; database unchanged.`,
);
