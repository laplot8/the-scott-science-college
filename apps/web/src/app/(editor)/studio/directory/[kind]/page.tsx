import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { currentEditor } from '@/lib/auth/session';
import { directoryKindSchema } from '@/lib/content/directory';
import { directoryModels } from '@/repositories/directory';
import { Breadcrumbs } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { DirectoryDeskTable, type DirectoryItemDto } from '@/components/studio/collection-tables';

export const metadata = {
  title: 'People and vacancies editorial desk',
  robots: { index: false, follow: false },
};

export default async function Desk({
  params,
}: {
  params: Promise<{ kind: string }>;
}) {
  if (!(await currentEditor())) redirect('/studio');
  const parsed = directoryKindSchema.safeParse((await params).kind);
  if (!parsed.success) notFound();
  const kind = parsed.data;
  const model = directoryModels[kind];

  const records = await model
    .find()
    .select('title state slug updatedAt')
    .sort({ updatedAt: -1, _id: -1 })
    .limit(100);

  const title = kind === 'faculty' ? 'Faculty desk' : 'Vacancy desk';

  const items: DirectoryItemDto[] = records.map((v) => ({
    id: String(v._id),
    title: v.title,
    slug: v.slug,
    state: v.state,
    kind,
    updatedAt: v.updatedAt ? v.updatedAt.toISOString() : null,
  }));

  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Studio', href: '/studio' }, { label: title }]} />
      <p className="eyebrow">Website editorial tools</p>
      <h1>{title}.</h1>
      <p>Use management-confirmed public content only. Unverified imports remain private drafts.</p>

      <div className="editor-actions" style={{ marginBottom: 24 }}>
        <Button asChild>
          <Link href={`/studio/directory/${kind}/new`}>
            Create {kind === 'faculty' ? 'profile' : 'vacancy'}
          </Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href={kind === 'faculty' ? '/faculty' : '/careers'}>
            View {kind === 'faculty' ? 'faculty' : 'careers'} page
          </Link>
        </Button>
      </div>

      <DirectoryDeskTable items={items} kind={kind} />
    </div>
  );
}
