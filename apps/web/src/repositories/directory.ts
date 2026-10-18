import 'server-only';
import { cache } from 'react';
import { FacultyProfile, Vacancy } from '@/models';
import { connectDb } from '@/lib/db/connection';
import { directorySchemas, type DirectoryKind, type DirectoryQuery } from '@/lib/content/directory';
import { publicFilter } from './editorial';
import { approvedImage } from './media';
import { compareFacultyProfiles, facultyDisplayText } from '@/lib/content/faculty-presentation';
export const directoryModels = { faculty: FacultyProfile, vacancies: Vacancy };
type DirectoryRecord = InstanceType<typeof FacultyProfile> | InstanceType<typeof Vacancy>;
export function directoryFields(kind: DirectoryKind, doc: DirectoryRecord) {
  const fields = Object.fromEntries(
    Object.keys(directorySchemas[kind].shape).map((key) => {
      let value: unknown =
        key === 'seoTitle'
          ? doc.get('seo')?.title
          : key === 'seoDescription'
            ? doc.get('seo')?.description
            : doc.get(key);
      if (value instanceof Date) value = value.toISOString();
      if (key === 'assetId' && value) value = String(value);
      return [key, value];
    }),
  );
  return directorySchemas[kind].parse(fields);
}
export const effectiveFacultyFilter = () => ({
  ...publicFilter,
  publishedAt: { $lte: new Date() },
  currentAppointmentVerified: true,
  consentApproved: true,
  verifiedUntil: { $gt: new Date() },
  sourceReference: { $type: 'string', $ne: '' },
  position: { $type: 'string', $ne: '' },
  department: { $type: 'string', $ne: '' },
});
export const effectiveVacancyFilter = () => ({
  ...publicFilter,
  publishedAt: { $lte: new Date() },
  recruitmentStatus: 'open',
  closesAt: { $gt: new Date() },
  sourceReference: { $type: 'string', $ne: '' },
  category: { $in: ['academic', 'administration', 'campus-support'] },
  employmentType: { $in: ['full-time', 'part-time', 'contract', 'temporary'] },
  location: { $type: 'string', $ne: '' },
  summary: { $type: 'string', $ne: '' },
  description: { $type: 'string', $ne: '' },
});
export const approvedFaculty = cache(async (scope: 'all' | 'home' = 'all') => {
  await connectDb();
  const result = [];
  for (const doc of await FacultyProfile.find({
    ...effectiveFacultyFilter(),
    ...(scope === 'home' ? { homeIntroduction: true } : {}),
  })
    .sort({ title: 1, _id: 1 })
    .limit(500)) {
    let fields;
    try {
      fields = directorySchemas.faculty.parse(directoryFields('faculty', doc));
    } catch {
      continue;
    }
    const {
      title,
      slug,
      position,
      department,
      specialty,
      biography,
      qualifications,
      leadershipGroup,
      homeIntroduction,
      assetId,
      seoTitle,
      seoDescription,
      appointmentYear,
      portraitApprovalConfirmed,
    } = fields;
    result.push({
      title: facultyDisplayText(title),
      slug,
      position: facultyDisplayText(position),
      department,
      specialty,
      description: biography,
      qualifications: qualifications.map(facultyDisplayText),
      group: leadershipGroup,
      homeIntroduction,
      appointmentYear: appointmentYear ?? undefined,
      seoTitle,
      seoDescription,
      image: portraitApprovalConfirmed ? await approvedImage(assetId) : undefined,
    });
  }
  return result;
});
export const approvedVacancies = cache(async () => {
  await connectDb();
  const result = [];
  for (const doc of await Vacancy.find(effectiveVacancyFilter())
    .sort({ publishedAt: -1, _id: -1 })
    .limit(500)) {
    let parsed;
    try {
      parsed = directorySchemas.vacancies.parse(directoryFields('vacancies', doc));
    } catch {
      continue;
    }
    const { sourceReference, developmentOnly, ...fields } = parsed;
    void sourceReference;
    void developmentOnly;
    result.push({
      ...fields,
      updatedAt: doc.updatedAt?.toISOString(),
      category: fields.category!,
      employmentType: fields.employmentType!,
      publishedAt: fields.publishedAt!,
      closesAt: fields.closesAt!,
    });
  }
  return result;
});
export type PublicFaculty = Awaited<ReturnType<typeof approvedFaculty>>[number];
export type PublicVacancy = Awaited<ReturnType<typeof approvedVacancies>>[number];
export async function facultyHub(query: DirectoryQuery) {
  const all = await approvedFaculty(),
    words = query.q.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const filtered = all
    .filter(
      (v) =>
        (!query.department || v.department === query.department) &&
        words.every((w) =>
          [v.title, v.department, v.position, v.specialty, ...v.qualifications]
            .join(' ')
            .toLocaleLowerCase()
            .includes(w),
        ),
    )
    .sort(compareFacultyProfiles);
  const pages = Math.max(1, Math.ceil(filtered.length / query.limit)),
    page = Math.min(pages, query.page);
  return {
    items: filtered.slice((page - 1) * query.limit, page * query.limit),
    total: filtered.length,
    page,
    pages,
    departments: [...new Set(all.map((v) => v.department))].sort(),
  };
}
export async function careersHub(query: DirectoryQuery) {
  const all = await approvedVacancies(),
    words = query.q.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const filtered = all.filter(
    (v) =>
      (!query.category || v.category === query.category) &&
      words.every((w) =>
        [v.title, v.summary, v.location].join(' ').toLocaleLowerCase().includes(w),
      ),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / query.limit)),
    page = Math.min(pages, query.page);
  return {
    items: filtered.slice((page - 1) * query.limit, page * query.limit),
    total: filtered.length,
    page,
    pages,
    categories: [...new Set(all.map((v) => v.category))],
  };
}
export const getVacancy = cache(async (slug: string) =>
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 160
    ? ((await approvedVacancies()).find((v) => v.slug === slug) ?? null)
    : null,
);
