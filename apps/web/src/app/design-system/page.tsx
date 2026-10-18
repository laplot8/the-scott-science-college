import { notFound } from 'next/navigation';
import { ComponentShowcase } from '@/components/sections/component-showcase';
import { Breadcrumbs } from '@/components/ui/primitives';
import { pageMetadata } from '@/lib/seo';
export const metadata = {
  ...pageMetadata('Component review', 'Local design system review.', '/design-system'),
  robots: { index: false, follow: false },
};
export default async function Components({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <div className="shell page-content">
      <Breadcrumbs items={[{ label: 'Component review' }]} />
      <h1>Component review</h1>
      <ComponentShowcase page={(await searchParams).page === '2' ? 2 : 1} />
    </div>
  );
}
