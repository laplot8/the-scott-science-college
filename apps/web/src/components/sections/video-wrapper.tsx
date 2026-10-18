'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { ApprovedImage, ApprovedVideo } from '@/repositories/media';
export function VideoWrapper({
  video,
  captions,
  poster,
}: {
  video: ApprovedVideo;
  captions?: string;
  poster?: ApprovedImage;
}) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  return (
    <div className="video-wrapper" style={{ aspectRatio: `${video.width}/${video.height}` }}>
      {failed ? (
        <div className="image-fallback" role="status">
          <p>This video could not load.</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setFailed(false);
              setAttempt((v) => v + 1);
            }}
          >
            Retry video
          </Button>
        </div>
      ) : (
        <video
          key={attempt}
          src={`${video.src}${attempt ? `?retry=${attempt}` : ''}`}
          controls
          playsInline
          preload="metadata"
          muted={!video.hasAudio}
          poster={poster?.src}
          aria-label={video.label}
          onError={() => setFailed(true)}
        >
          {captions && (
            <track kind="captions" src={captions} srcLang="en" label="English captions" default />
          )}
          Your browser does not support this video.
        </video>
      )}
    </div>
  );
}
