import type { Metadata } from 'next';
export function collectionMetadata(
  base: Metadata,
  query: Record<string, string | string[] | undefined>,
): Metadata {
  return Object.keys(query).length ? { ...base, robots: { index: false, follow: true } } : base;
}
export function pageMetadata(title: string, description: string, path: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      type: 'website',
      images: [
        {
          url: '/opengraph-image',
          width: 1200,
          height: 630,
          alt: 'The Scott Science College — explore your next chapter',
        },
      ],
    },
    twitter: { card: 'summary_large_image', title, description, images: ['/opengraph-image'] },
  };
}
