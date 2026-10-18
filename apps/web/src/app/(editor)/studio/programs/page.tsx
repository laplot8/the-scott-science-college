import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentEditor } from '@/lib/auth/session';
import { Program } from '@/models';
import { paginationSchema } from '@/lib/validation';
import { Breadcrumbs, Badge, EmptyState, Pagination } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
export const metadata = {
  title: 'Program editorial desk',
  robots: { index: false, follow: false },
};
export default async function ProgramDesk({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await currentEditor())) redirect('/studio');
  const parsed = paginationSchema.safeParse(await searchParams),
    query = parsed.success ? parsed.data : { page: 1, limit: 20 };
  const total = await Program.countDocuments(),
    pages = Math.max(1, Math.ceil(total / query.limit)),
    page = Math.min(query.page, pages);
  const records = await Program.find()
    .select('title slug state developmentOnly')
    .sort({ updatedAt: -1, _id: -1 })
    .skip((page - 1) * query.limit)
    .limit(query.limit);
  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Studio', href: '/studio' }, { label: 'Program desk' }]} />
      <p className="eyebrow">Website editorial tools</p>
      <h1>Program desk.</h1>
      <p>
        Publish only current college-confirmed offerings. Unknown details stay blank; affiliation
        and intake require evidence.
      </p>
      <div className="editor-actions">
        <Button asChild>
          <Link href="/studio/programs/new">Create program</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/academics">View Academics</Link>
        </Button>
      </div>
      {records.length ? (
        <div className="news-desk-list">
          {records.map((v) => (
            <article key={String(v._id)}>
              <div>
                <h2>
                  <Link href={`/studio/programs/${v._id}`}>{v.title}</Link>
                </h2>
                <p>/academics · {v.slug}</p>
              </div>
              <div>
                <Badge>{v.state}</Badge>
                {v.developmentOnly && <span>Development only</span>}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState title="No program drafts yet.">
          Create a draft to begin a verified listing.
        </EmptyState>
      )}
      {pages > 1 && (
        <Pagination
          page={page}
          pages={pages}
          href={(value) => `/studio/programs?page=${value}&limit=${query.limit}`}
        />
      )}
    </div>
  );
}
