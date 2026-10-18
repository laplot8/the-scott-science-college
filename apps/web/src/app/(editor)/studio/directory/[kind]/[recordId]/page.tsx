import { notFound, redirect } from 'next/navigation';
import { currentEditor } from '@/lib/auth/session';
import { directoryKindSchema } from '@/lib/content/directory';
import { objectIdSchema } from '@/lib/content/news';
import { directoryModels } from '@/repositories/directory';
import { editorDirectoryDto } from '@/services/directory-editor';
import { newsEditorOptions } from '@/repositories/news-editor';
import { DirectoryEditor } from '@/components/sections/directory-editor';
import { Breadcrumbs } from '@/components/ui/primitives';
export const metadata = {
  title: 'Edit verified public record',
  robots: { index: false, follow: false },
};
export default async function Edit({
  params,
}: {
  params: Promise<{ kind: string; recordId: string }>;
}) {
  const actor = await currentEditor();
  if (!actor) redirect('/studio');
  const route = await params,
    kindResult = directoryKindSchema.safeParse(route.kind);
  if (!kindResult.success) notFound();
  const kind = kindResult.data,
    isNew = route.recordId === 'new';
  if (!isNew && !objectIdSchema.safeParse(route.recordId).success) notFound();
  const record = isNew ? null : await directoryModels[kind].findById(route.recordId);
  if (!isNew && !record) notFound();
  const { images } = await newsEditorOptions();
  return (
    <div className="shell page-content">
      <Breadcrumbs
        items={[
          {
            label: kind === 'faculty' ? 'Faculty desk' : 'Vacancy desk',
            href: `/studio/directory/${kind}`,
          },
          { label: isNew ? 'Create draft' : 'Edit record' },
        ]}
      />
      <p className="eyebrow">Website editorial tools</p>
      <h1>
        {isNew ? 'Create' : 'Edit'} {kind === 'faculty' ? 'profile' : 'vacancy'}.
      </h1>
      <DirectoryEditor
        key={route.recordId}
        kind={kind}
        role={actor.role}
        images={images}
        initial={record ? editorDirectoryDto(kind, record) : undefined}
      />
    </div>
  );
}
