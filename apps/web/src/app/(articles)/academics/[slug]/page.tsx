import { notFound, permanentRedirect } from 'next/navigation';
import { getApprovedProgram } from '@/repositories/programs';
import { programListingHref } from '@/lib/content/program-presentation';

// Keep previously shared public links useful without a separate course page.
export default async function FormerProgramPage({ params }: { params: Promise<{ slug: string }> }) {
  const item = await getApprovedProgram((await params).slug);
  if (!item) notFound();
  permanentRedirect(programListingHref(item));
}
