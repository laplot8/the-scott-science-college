import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { currentEditor } from '@/lib/auth/session';
import { directoryKindSchema } from '@/lib/content/directory';
import { directoryModels } from '@/repositories/directory';
import { paginationSchema } from '@/lib/validation';
import { Badge, Breadcrumbs, EmptyState, Pagination } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
export const metadata = {
  title: 'People and vacancies editorial desk',
  robots: { index: false, follow: false },
};
export default async function Desk({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await currentEditor())) redirect('/studio');
  const parsed = directoryKindSchema.safeParse((await params).kind);
  if (!parsed.success) notFound();
  const kind = parsed.data,
    model = directoryModels[kind],
    query = paginationSchema.parse(await searchParams),
    total = await model.countDocuments(),
    pages = Math.max(1, Math.ceil(total / query.limit)),
    page = Math.min(query.page, pages),
    records = await model
      .find()
      .select('title state slug')
      .sort({ updatedAt: -1, _id: -1 })
      .skip((page - 1) * query.limit)
      .limit(query.limit),
    title = kind === 'faculty' ? 'Faculty desk' : 'Vacancy desk';
  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Studio', href: '/studio' }, { label: title }]} />
      <p className="eyebrow">Website editorial tools</p>
      <h1>{title}.</h1>
      <p>Use management-confirmed public content only. Unverified imports remain private drafts.</p>
      <div className="editor-actions">
        <Button asChild>
          <Link href={`/studio/directory/${kind}/new`}>
            Create {kind === 'faculty' ? 'profile' : 'vacancy'}
          </Link>
        </Button>
        <Link href={kind === 'faculty' ? '/faculty' : '/careers'}>View public page</Link>
      </div>
      {records.length ? (
        <div className="news-desk-list">
          {records.map((v) => (
            <article key={String(v._id)}>
              <h2>
                <Link href={`/studio/directory/${kind}/${v._id}`}>{v.title}</Link>
              </h2>
              <Badge>{v.state}</Badge>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState title="No records yet.">Create a draft to begin a verified listing.</EmptyState>
      )}
      {pages > 1 && (
        <Pagination
          page={page}
          pages={pages}
          href={(value) => `/studio/directory/${kind}?page=${value}&limit=${query.limit}`}
        />
      )}
    </div>
  );
}
