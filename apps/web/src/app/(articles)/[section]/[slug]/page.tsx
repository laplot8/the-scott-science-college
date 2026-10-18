import { notFound } from 'next/navigation';
import { getPublicDetail } from '@/repositories/public-site';
import { Breadcrumbs } from '@/components/ui/primitives';
import { AccessibleLightbox } from '@/components/ui/interactive';
import { ImageWrapper } from '@/components/ui/image-wrapper';
import { pageMetadata } from '@/lib/seo';
import { cache } from 'react';
const detail = cache(getPublicDetail);
type Props = { params: Promise<{ section: string; slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { section, slug } = await params;
  const item = await detail(section, slug);
  return item ? pageMetadata(item.title, item.body.slice(0, 160), `/${section}/${slug}`) : {};
}
export default async function Detail({ params }: Props) {
  const { section, slug } = await params;
  const item = await detail(section, slug);
  if (!item) notFound();
  return (
    <article className="shell page-content">
      <Breadcrumbs
        items={[
          {
            label: section === 'news' ? 'News' : 'Gallery',
            href: `/${section}`,
          },
          { label: item.title },
        ]}
      />
      <h1>{item.title}</h1>
      <p className="prose">{item.body}</p>
      {item.images.length > 0 && (
        <div className="grid-3">
          {item.images.map((img) => (
            <div key={img.src}>
              <ImageWrapper {...img} />
              <AccessibleLightbox image={img} />
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
