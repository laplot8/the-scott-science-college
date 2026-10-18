import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';
const directory = process.env.SCOTT_BUILD_DIR ?? '.next';
if (!['.next', '.next-engineering'].includes(directory))
  throw new Error('Unsupported build directory.');
const req = createRequire(resolve('apps/web', directory, 'standalone/apps/web/server.js'));
const nextRequire = createRequire(req.resolve('next/package.json'));
const { getSharp, optimizeImage } = nextRequire('./dist/server/image-optimizer/transform.js');
const sharp = getSharp();
const source = await sharp({
  create: { width: 200, height: 100, channels: 3, background: '#15364a' },
})
  .png()
  .toBuffer();
const result = await optimizeImage({
  buffer: source,
  contentType: 'image/webp',
  quality: 75,
  width: 32,
});
const info = await sharp(result).metadata();
if (info.width !== 32 || info.height !== 16 || info.format !== 'webp')
  throw Error('Standalone image runtime did not perform the requested resize/format conversion');
const report = {
  checkedAt: new Date().toISOString(),
  platform: process.platform,
  source: { width: 200, height: 100, format: 'png' },
  output: { width: info.width, height: info.height, format: info.format },
  nativeRuntimeWorks: true,
};
if (process.env.STANDALONE_IMAGE_REPORT)
  await writeFile(
    resolve(process.env.STANDALONE_IMAGE_REPORT),
    JSON.stringify(report, null, 2) + '\n',
  );
console.log(JSON.stringify(report));
