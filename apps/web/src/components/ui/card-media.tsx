import Image from 'next/image';
import { BookOpen, FileText, Images } from 'lucide-react';
import { ImageWrapper } from './image-wrapper';
import type { ContentCard } from '@/lib/content/contracts';
import type { CSSProperties } from 'react';
import { facultyPortraitPosition } from '@/lib/content/faculty-presentation';

type MediaKind = 'person' | 'program' | 'news' | 'gallery';

/** Shared thumbnail frame; a missing photo is an explicit interface placeholder. */
export function CardMedia({
  image,
  kind,
  title,
  sizes,
  priority,
}: {
  image?: ContentCard['image'];
  kind: MediaKind;
  title: string;
  sizes?: string;
  priority?: boolean;
}) {
  const Icon = kind === 'program' ? BookOpen : kind === 'news' ? FileText : Images;
  const label =
    kind === 'person'
      ? 'Photo unavailable'
      : kind === 'program'
        ? 'Program information'
        : kind === 'news'
          ? 'College news'
          : 'Gallery photograph unavailable';
  return (
    <div
      className={`card-media card-media-${kind}`}
      style={
        kind === 'person'
          ? ({ '--card-object-position': facultyPortraitPosition(title) } as CSSProperties)
          : undefined
      }
    >
      {image ? (
        <ImageWrapper
          {...image}
          alt={kind === 'person' ? title : image.alt}
          sizes={sizes}
          priority={priority}
        />
      ) : (
        <div
          className="card-media-placeholder"
          role="img"
          aria-label={`${kind === 'person' ? 'Default profile image' : label}: ${title}`}
        >
          {kind === 'person' ? (
            <Image
              src="/images/profile-placeholder.webp"
              alt=""
              width={64}
              height={64}
              unoptimized
            />
          ) : (
            <Icon size={56} strokeWidth={1} aria-hidden />
          )}
          <span>{label}</span>
        </div>
      )}
    </div>
  );
}
