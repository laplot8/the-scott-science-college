import { PublicDirectory } from '@/components/sections/public-directory';
import { pageMetadata, collectionMetadata } from '@/lib/seo';
const baseMetadata = pageMetadata(
  'Faculty & academic leadership',
  'Meet the faculty, academic leadership and support staff at The Scott Science College.',
  '/faculty',
);
export default function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <PublicDirectory kind="faculty" searchParams={searchParams} />;
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return collectionMetadata(baseMetadata, await searchParams);
}
