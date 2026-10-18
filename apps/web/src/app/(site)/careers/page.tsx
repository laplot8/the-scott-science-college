import { PublicDirectory } from '@/components/sections/public-directory';
import { pageMetadata, collectionMetadata } from '@/lib/seo';
const baseMetadata = pageMetadata(
  'Careers at Scott',
  'Explore current verified college vacancies, role requirements and recruitment guidance.',
  '/careers',
);
export default function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <PublicDirectory kind="careers" searchParams={searchParams} />;
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return collectionMetadata(baseMetadata, await searchParams);
}
