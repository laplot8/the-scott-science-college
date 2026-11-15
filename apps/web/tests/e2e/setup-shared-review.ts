import { readFile } from 'node:fs/promises';
import mongoose from 'mongoose';

const sourceFiles = {
  'banner_1.jpeg': 'Scott College community photograph',
  'thumb_3.jpeg': 'Scott College laboratory collage',
  'thumb_6.jpeg': 'Scott College courtyard gathering',
} as const;

export default async function setup() {
  const uri = process.env.SCOTT_SHARED_TEST_URI ?? '';
  if (!/^mongodb:\/\/127\.0\.0\.1:27018\/scott_shared_e2e_[a-z0-9_]+$/.test(uri))
    throw new Error('Shared visual fixtures require an isolated local database.');

  const manifest = JSON.parse(
    await readFile(new URL('../../../../content/source-manifest.json', import.meta.url), 'utf8'),
  ) as {
    assets: {
      sourceUrl: string;
      filename: string;
      sha256: string;
      width: number;
      height: number;
      rightsStatus: string;
      consentStatus: string;
    }[];
  };
  const client = await new mongoose.mongo.MongoClient(uri).connect();
  try {
    const db = client.db();
    const reviewer = new mongoose.Types.ObjectId();
    for (const [name, alt] of Object.entries(sourceFiles)) {
      const asset = manifest.assets.find(
        (entry) =>
          entry.sourceUrl === `https://scott.edu.pk/assets/frontend/img/${name}` &&
          entry.rightsStatus === 'approved' &&
          entry.consentStatus === 'owner-confirmed-for-project',
      );
      if (!asset) throw new Error(`Missing approved shared visual asset ${name}`);
      const { sourceUrl, filename, sha256, width, height } = asset;
      await db.collection('assetrecords').updateOne(
        { sourceUrl },
        {
          $setOnInsert: {
            sourceUrl,
            filename,
            sha256,
            width,
            height,
            alt,
            mediaKind: 'image',
            mimeType: 'image/webp',
            rightsStatus: 'approved',
            consentRequired: true,
            consentApproved: true,
            approvedBy: reviewer,
          },
        },
        { upsert: true },
      );
    }
    await db.collection('notices').updateOne(
      { slug: 'shared-review-fixture' },
      {
        $setOnInsert: {
          title: 'Synthetic QA notice',
          audience: 'public',
          state: 'published',
          needsVerification: false,
          developmentOnly: false,
          approvedBy: reviewer,
          approvedAt: new Date(),
          publishedAt: new Date(),
        },
      },
      { upsert: true },
    );
  } finally {
    await client.close();
  }
}
