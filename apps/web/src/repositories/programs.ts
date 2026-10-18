import 'server-only';
import { cache } from 'react';
import { z } from '@/lib/validation/runtime';
import { Program } from '@/models';
import { connectDb } from '@/lib/db/connection';
import {
  programCategories,
  programDraftSchema,
  programIdentity,
  type ProgramQuery,
} from '@/lib/content/programs';
import { publicFilter } from './editorial';
import { approvedImage } from './media';
export const effectiveProgramFilter = () => ({
  ...publicFilter,
  publishedAt: { $lte: new Date() },
  sourceReference: { $type: 'string', $ne: '' },
  category: { $in: Object.keys(programCategories) },
});
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
export function programFields(doc: InstanceType<typeof Program>) {
  return programDraftSchema.parse({
    title: doc.title,
    slug: doc.slug,
    category: doc.get('category') ?? null,
    summary: text(doc.get('summary')),
    description: text(doc.get('description')),
    duration: text(doc.get('duration')),
    structure: text(doc.get('structure')),
    studyGoals: doc.get('studyGoals') ?? [],
    pathways: doc.get('pathways') ?? [],
    facilities: doc.get('facilities') ?? [],
    faqs: (doc.get('faqs') ?? []).map((v: { question: string; answer: string }) => ({
      question: v.question,
      answer: v.answer,
    })),
    accreditation: text(doc.get('accreditation')),
    eligibility: text(doc.get('eligibility')),
    subjects: doc.get('subjects') ?? [],
    combinations: doc.get('combinations') ?? [],
    affiliation: text(doc.get('affiliation')),
    intakeStatus: doc.get('intakeStatus') ?? 'unknown',
    assetId: doc.get('assetId') ? String(doc.get('assetId')) : null,
    imageCaption: text(doc.get('imageCaption')),
    sortOrder: doc.get('sortOrder') ?? 0,
    sourceReference: text(doc.get('sourceReference')),
    developmentOnly: doc.developmentOnly ?? true,
    publishedAt: doc.publishedAt?.toISOString() ?? null,
    seoTitle: text(doc.get('seo')?.title),
    seoDescription: text(doc.get('seo')?.description),
  });
}
const loadPrograms = cache(async () => {
  await connectDb();
  const docs = await Program.find(effectiveProgramFilter())
    .sort({ sortOrder: 1, title: 1, _id: 1 })
    .limit(500);
  const seen = new Set<string>();
  const items = [];
  for (const doc of docs) {
    let fields;
    try {
      fields = programFields(doc);
    } catch {
      continue;
    }
    const identity = programIdentity(fields.title);
    if (!identity || !fields.sourceReference || seen.has(identity)) continue;
    seen.add(identity);
    const {
      sourceReference,
      developmentOnly,
      publishedAt,
      assetId,
      seoTitle,
      seoDescription,
      ...publicFields
    } = fields;
    void sourceReference;
    void developmentOnly;
    void publishedAt;
    items.push({
      updatedAt: doc.updatedAt?.toISOString(),
      ...publicFields,
      category: fields.category!,
      image: await approvedImage(assetId),
      seoTitle,
      seoDescription,
    });
  }
  return items;
});
export type PublicProgram = Awaited<ReturnType<typeof loadPrograms>>[number];
export const approvedPrograms = loadPrograms;
export async function getProgramHub(query: ProgramQuery) {
  const all = await loadPrograms();
  const words = query.q.normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 20);
  const filtered = all.filter(
    (v) =>
      (!query.category || v.category === query.category) &&
      words.every((word) =>
        [v.title, v.summary, ...v.subjects, ...v.combinations]
          .join(' ')
          .normalize('NFKC')
          .toLowerCase()
          .includes(word),
      ),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / query.limit)),
    page = Math.min(query.page, pages);
  return {
    items: filtered.slice((page - 1) * query.limit, page * query.limit),
    total: filtered.length,
    page,
    pages,
    limit: query.limit,
    categories: Object.entries(programCategories)
      .filter(([value]) => all.some((v) => v.category === value))
      .map(([value, label]) => ({ value, label })),
  };
}
export const getApprovedProgram = cache(async (slug: string) => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 160) return null;
  return (await loadPrograms()).find((v) => v.slug === slug) ?? null;
});
export const academicsSettingSchema = z
  .object({
    scholarshipNote: z.string().trim().min(1).max(700),
    sourceReferences: z.array(z.string().trim().min(1).max(1000)).min(1).max(10),
  })
  .strict();
