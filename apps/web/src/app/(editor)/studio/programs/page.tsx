import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentEditor } from '@/lib/auth/session';
import { Program } from '@/models';
import { Breadcrumbs } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { ProgramDeskTable, type ProgramItemDto } from '@/components/studio/collection-tables';

export const metadata = {
  title: 'Program editorial desk',
  robots: { index: false, follow: false },
};

export default async function ProgramDesk() {
  if (!(await currentEditor())) redirect('/studio');

  const records = (await Program.find()
    .select('title slug state developmentOnly category intakeStatus updatedAt')
    .sort({ updatedAt: -1, _id: -1 })
    .limit(100)
    .lean()) as Array<{
    _id: unknown;
    title: string;
    slug: string;
    state: string;
    developmentOnly?: boolean;
    category?: string;
    intakeStatus?: string;
    updatedAt?: Date | null;
  }>;

  const items: ProgramItemDto[] = records.map((v) => ({
    id: String(v._id),
    title: v.title,
    slug: v.slug,
    state: v.state,
    developmentOnly: !!v.developmentOnly,
    category: v.category,
    intakeStatus: v.intakeStatus,
    updatedAt: v.updatedAt ? new Date(v.updatedAt).toISOString() : null,
  }));

  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Studio', href: '/studio' }, { label: 'Program desk' }]} />
      <p className="eyebrow">Website editorial tools</p>
      <h1>Program desk.</h1>
      <p>
        Publish only current college-confirmed offerings. Unknown details stay blank; affiliation
        and intake require evidence.
      </p>

      <div className="editor-actions" style={{ marginBottom: 24 }}>
        <Button asChild>
          <Link href="/studio/programs/new">Create program</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/academics">View Academics</Link>
        </Button>
      </div>

      <ProgramDeskTable items={items} />
    </div>
  );
}
