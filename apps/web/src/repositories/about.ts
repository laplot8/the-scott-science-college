import 'server-only';
import { connectDb } from '@/lib/db/connection';
import { SiteSetting } from '@/models';
import { approvedFaculty } from './directory';
import { approvedImage } from './public-site';
import { aboutSettingSchema, type AboutContent } from '@/lib/content/about';
import type { ContentCard } from '@/lib/content/contracts';
import { logEvent } from '@/lib/logging';
export type LeadershipProfile = ContentCard & {
  group: 'board' | 'administration' | 'coordination';
  qualifications: string[];
  appointmentYear?: number;
};
export async function getPublicAbout() {
  try {
    await connectDb();
    const [setting, records] = await Promise.all([
      SiteSetting.findOne({
        key: 'aboutContent',
        needsVerification: false,
        approvedAt: { $type: 'date' },
        approvedBy: { $type: 'objectId' },
      }),
      approvedFaculty().then((records) => records.filter((v) => v.group).slice(0, 12)),
    ]);
    const parsed = aboutSettingSchema.safeParse(setting?.value);
    let content: AboutContent | null = null;
    let image: ContentCard['image'];
    if (parsed.success) {
      const { sourceReferences, campusAssetId, ...publicContent } = parsed.data;
      void sourceReferences; // Approval evidence remains internal.
      content = publicContent;
      image = await approvedImage(campusAssetId);
    }
    const profiles: LeadershipProfile[] = records.map((record) => ({
      ...record,
      group: record.group!,
    }));
    return { unavailable: false, content, image, profiles };
  } catch {
    logEvent('about_content_unavailable', { code: 'DATABASE_UNAVAILABLE' });
    return {
      unavailable: true,
      content: null,
      image: undefined,
      profiles: [] as LeadershipProfile[],
    };
  }
}
