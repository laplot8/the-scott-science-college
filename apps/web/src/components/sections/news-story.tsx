import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { CardMedia } from '@/components/ui/card-media';
import { newsDate } from '@/lib/content/news';
import type { PublicNews } from '@/repositories/news';
export function NewsStory({ item, featured = false }: { item: PublicNews; featured?: boolean }) {
  const Heading = featured ? 'h2' : 'h3';
  return (
    <article className={featured ? 'news-feature' : 'editorial-card news-story'}>
      <CardMedia image={item.image} kind="news" title={item.title} priority={featured} />
      <div className="card-content">
        {featured && <p className="eyebrow">Featured story</p>}
        <div className="news-byline">
          <span>{item.category}</span>
          <time dateTime={item.date}>{newsDate(item.date)}</time>
        </div>
        <Heading>
          <Link href={`/news/${item.slug}`}>{item.title}</Link>
        </Heading>
        <p>{item.description}</p>
        <Link className="text-link" href={`/news/${item.slug}`} aria-label={`Read: ${item.title}`}>
          Read story <ArrowUpRight size={18} aria-hidden />
        </Link>
      </div>
    </article>
  );
}
