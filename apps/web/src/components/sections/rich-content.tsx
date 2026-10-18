import Link from 'next/link';
import { ImageWrapper } from '@/components/ui/image-wrapper';
import { VideoWrapper } from './video-wrapper';
import type { PublicRichBlock } from '@/repositories/rich-content';
export function RichContent({ blocks, fallback }: { blocks: PublicRichBlock[]; fallback: string }) {
  return (
    <div className="article-body">
      {blocks.length
        ? blocks.map((block, i) => {
            if (block.type === 'paragraph')
              return (
                <p key={i}>
                  {block.emphasis === 'strong' ? (
                    <strong>{block.text}</strong>
                  ) : block.emphasis === 'em' ? (
                    <em>{block.text}</em>
                  ) : (
                    block.text
                  )}
                </p>
              );
            if (block.type === 'heading')
              return block.level === 2 ? (
                <h2 key={i}>{block.text}</h2>
              ) : (
                <h3 key={i}>{block.text}</h3>
              );
            if (block.type === 'list') {
              const List = block.ordered ? 'ol' : 'ul';
              return (
                <List key={i}>
                  {block.items.map((item, n) => (
                    <li key={n}>{item}</li>
                  ))}
                </List>
              );
            }
            if (block.type === 'quote')
              return (
                <blockquote key={i}>
                  <p>{block.text}</p>
                  {block.attribution && <cite>{block.attribution}</cite>}
                </blockquote>
              );
            if (block.type === 'link')
              return (
                <p key={i}>
                  {block.href.startsWith('/') ? (
                    <Link href={block.href}>{block.label}</Link>
                  ) : (
                    <a href={block.href} target="_blank" rel="noopener noreferrer">
                      {block.label}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  )}
                </p>
              );
            if (block.type === 'image')
              return (
                <figure key={i}>
                  <ImageWrapper {...block.image} sizes="(max-width: 767px) 100vw, 740px" />
                  <figcaption>
                    {block.caption}
                    {block.image.credit && (
                      <span className="media-credit">Credit: {block.image.credit}</span>
                    )}
                  </figcaption>
                </figure>
              );
            return (
              <figure key={i}>
                <VideoWrapper {...block} />
                <figcaption>
                  {block.caption}
                  {block.video.credit && (
                    <span className="media-credit">Credit: {block.video.credit}</span>
                  )}
                </figcaption>
              </figure>
            );
          })
        : fallback
            .split(/\n\s*\n/)
            .filter((v) => v.trim())
            .map((paragraph, i) => <p key={i}>{paragraph}</p>)}
    </div>
  );
}
