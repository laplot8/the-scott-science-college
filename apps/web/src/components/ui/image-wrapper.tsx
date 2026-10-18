'use client';
import { useState } from 'react';
import Image from 'next/image';
import { ImageOff } from 'lucide-react';
import { Button } from './button';
/** Changing the resource starts a new recovery state, including in reused lightboxes. */
export function ImageWrapper(props: Parameters<typeof RecoverableImage>[0]) {
  return <RecoverableImage key={props.src} {...props} />;
}
function RecoverableImage({
  src,
  alt,
  width,
  height,
  priority = false,
  eager = false,
  blurDataURL,
  retryable = true,
  sizes = '(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 40vw',
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  priority?: boolean;
  eager?: boolean;
  blurDataURL?: string;
  retryable?: boolean;
  sizes?: string;
}) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  return (
    <div className="image-wrapper" style={{ aspectRatio: `${width}/${height}` }}>
      {failed ? (
        <div className="image-fallback">
          <ImageOff aria-hidden />
          <span>{alt}</span>
          {retryable && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setFailed(false);
                setAttempt((v) => v + 1);
              }}
            >
              Retry image
            </Button>
          )}
        </div>
      ) : (
        <Image
          key={attempt}
          src={attempt ? `${src}${src.includes('?') ? '&' : '?'}retry=${attempt}` : src}
          alt={alt}
          width={width}
          height={height}
          sizes={sizes}
          placeholder={blurDataURL ? 'blur' : 'empty'}
          blurDataURL={blurDataURL}
          preload={priority}
          fetchPriority={priority ? 'high' : undefined}
          loading={!priority && (eager || attempt > 0) ? 'eager' : undefined}
          unoptimized={attempt > 0}
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
