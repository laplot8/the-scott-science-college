import Link from 'next/link';
import { Breadcrumbs, SectionHeading } from '@/components/ui/primitives';
import { ImageWrapper } from '@/components/ui/image-wrapper';
import { newsDate } from '@/lib/content/news';
import type { getNewsArticle, PublicNews } from '@/repositories/news';
import { NewsStory } from './news-story';
import { RichContent } from './rich-content';
import { ArticleShare } from './article-share';
export type ArticleContent = NonNullable<Awaited<ReturnType<typeof getNewsArticle>>>;
export function NewsArticleView({
  item,
  related = [],
  preview = false,
}: {
  item: ArticleContent;
  related?: PublicNews[];
  preview?: boolean;
}) {
  return (
    <article className="shell page-content news-article">
      {preview && (
        <div className="preview-banner" role="status">
          Private editorial preview. This content is not a public announcement.
        </div>
      )}
      <Breadcrumbs
        items={[
          { label: preview ? 'News desk' : 'News', href: preview ? '/studio/news' : '/news' },
          { label: item.title },
        ]}
      />
      <header className="article-heading">
        <p className="eyebrow">{item.category}</p>
        <h1>{item.title}</h1>
        <p className="lead">{item.description}</p>
        <div className="article-dateline">
          {preview && (
            <span>{item.date ? 'Planned publication:' : 'Publication date not set.'}</span>
          )}
          {item.date && <time dateTime={item.date}>{newsDate(item.date)}</time>}
          {item.authorLabel && <span>By {item.authorLabel}</span>}
          {item.modified && (
            <span>
              Updated <time dateTime={item.modified}>{newsDate(item.modified)}</time>
            </span>
          )}
        </div>
      </header>
      {item.image && (
        <figure className="article-cover">
          <ImageWrapper {...item.image} priority sizes="(max-width: 767px) 100vw, 1000px" />
          <figcaption>
            {item.imageCaption}
            {item.image.credit && <span className="media-credit">Credit: {item.image.credit}</span>}
          </figcaption>
        </figure>
      )}
      <RichContent blocks={item.blocks} fallback={item.body} />
      {!preview && <ArticleShare title={item.title} />}
      <footer className="article-footer">
        <Link href={preview ? '/studio/news' : '/news'} className="text-link">
          ← {preview ? 'Back to news desk' : 'All news & announcements'}
        </Link>
        {!preview && (
          <Link href="/contact" className="text-link">
            Ask a question ↗
          </Link>
        )}
      </footer>
      {!!related.length && (
        <section className="related-news">
          <SectionHeading eyebrow="Continue reading" title="Related stories." />
          <div className="grid-3">
            {related.map((story) => (
              <NewsStory key={story.slug} item={story} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
