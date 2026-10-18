/** A direct, same-origin URL avoids public optimizer caching and rewrite/proxy hops. */
export default function collegeImageLoader({
  src,
  width,
  quality,
}: {
  src: string;
  width: number;
  quality?: number;
}) {
  if (/^\/api\/media\/[a-f0-9]{24}$/.test(src))
    return `${src}/optimized?w=${width}&q=${quality ?? 75}`;
  if (['/opengraph-image', '/images/profile-placeholder.webp'].includes(src))
    return `${src}?w=${width}`;
  // Unrecognized resources fail through the restricted legacy gate, never an external origin.
  return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${quality ?? 75}`;
}
