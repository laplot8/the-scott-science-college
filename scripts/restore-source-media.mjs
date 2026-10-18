import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const root = resolve('.');
const req = createRequire(resolve('apps/web/package.json'));
const sharp = createRequire(req.resolve('next/package.json'))('sharp');
const ledger = JSON.parse(await readFile('content/migration/assets.json', 'utf8'));
const approval = JSON.parse(await readFile('content/migration/owner-authorization.json', 'utf8'));
if (!approval.rightsApproved || !approval.identifiablePhotoConsentConfirmed)
  throw Error('Recorded owner permission required');
const folder = resolve('apps/web/.local/media');
await mkdir(folder, { recursive: true });
let kept = 0,
  restored = 0;
for (const asset of ledger.assets) {
  if (!/^scott-[a-f0-9]{16}\.(png|webp)$/.test(asset.filename))
    throw Error('Invalid local filename');
  const url = new URL(asset.sourceUrl);
  if (
    url.protocol !== 'https:' ||
    !['scott.edu.pk', 'www.scott.edu.pk'].includes(url.hostname) ||
    url.username ||
    url.password ||
    url.port ||
    url.search ||
    url.hash
  )
    throw Error('Invalid source origin');
  try {
    const current = await readFile(resolve(folder, asset.filename));
    if (createHash('sha256').update(current).digest('hex') === asset.sha256) {
      kept++;
      continue;
    }
    throw Error('Existing bytes differ; preserve and review ' + asset.filename);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const response = await fetch(url, { signal: AbortSignal.timeout(25000) });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/'))
    throw Error('Source image unavailable');
  const bytes = Buffer.from(await response.arrayBuffer());
  if (
    bytes.length > 15 * 1024 * 1024 ||
    createHash('sha256').update(bytes).digest('hex') !== asset.sourceSha256
  )
    throw Error('Source bytes changed; review required');
  const pipeline = sharp(bytes, { limitInputPixels: 40000000 }).rotate();
  const processed = asset.filename.endsWith('.png')
    ? await pipeline.png().toBuffer()
    : await pipeline
        .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer();
  if (createHash('sha256').update(processed).digest('hex') !== asset.sha256)
    throw Error('Processing differs from recorded version; review required');
  await writeFile(resolve(folder, asset.filename), processed, { flag: 'wx' });
  restored++;
  await new Promise((done) => setTimeout(done, 500));
}
console.log(JSON.stringify({ kept, restored, publicationChanged: false, root }));
