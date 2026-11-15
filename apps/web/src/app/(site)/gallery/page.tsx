import Link from 'next/link';
import { Camera, ArrowUpRight } from 'lucide-react';
import { pageMetadata, collectionMetadata } from '@/lib/seo';
import { galleryQuerySchema, galleryHref } from '@/lib/content/gallery';
import { getGalleryHub } from '@/repositories/gallery';
import {
  Breadcrumbs,
  SectionContainer,
  EmptyState,
  FormField,
  Select,
  Pagination,
  TextField,
} from '@/components/ui/primitives';
import { RetryPanel } from '@/components/ui/site-feedback';
import { Button } from '@/components/ui/button';
import { GalleryGrid } from '@/components/sections/gallery-grid';
import { ImageWrapper } from '@/components/ui/image-wrapper';
import { logEvent } from '@/lib/logging';
import { ReactiveCollection } from '@/components/sections/reactive-collection';
const baseMetadata = pageMetadata(
  'Gallery',
  'Explore approved college photographs and curated albums from The Scott Science College.',
  '/gallery',
);
export default async function GalleryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const parsed = galleryQuerySchema.safeParse(await searchParams);
  const query = parsed.success ? parsed.data : galleryQuerySchema.parse({});
  let hub: Awaited<ReturnType<typeof getGalleryHub>> | null = null;
  try {
    hub = await getGalleryHub(query);
  } catch {
    logEvent('gallery_unavailable', { code: 'DATABASE_UNAVAILABLE' });
  }
  const filtered = !!(query.q || query.category || query.album);
  return (
    <>
      <section className="gallery-hero gallery-hero--premium surface">
        <div className="shell">
          <Breadcrumbs items={[{ label: 'Gallery' }]} />
          <div className="news-hero-inner">
            <div>
              <p className="eyebrow">Through the lens</p>
              <h1>
                College life,
                <br />
                in focus.
              </h1>
            </div>
            <p className="lead">Explore photographs and stories from approved college albums.</p>
          </div>
        </div>
      </section>
      <SectionContainer className="gallery-hub gallery-hub--premium">
        <ReactiveCollection
          summary={
            hub
              ? `${hub.total} photographs found in ${hub.matchingAlbums.length} albums`
              : 'Gallery temporarily unavailable'
          }
          paginationFocusTargetId="gallery-grid-start"
          paginationScrollBehavior="smooth"
        >
          {!parsed.success && (
            <p className="error" role="alert">
              These gallery filters are invalid. Choose an album or view all photographs.
            </p>
          )}
          {hub && (
            <>
              <nav className="news-filters" aria-label="Gallery categories">
                <Link
                  href={galleryHref(query, { category: '', album: '', page: 1 })}
                  aria-current={!query.category ? 'page' : undefined}
                >
                  All photographs
                </Link>
                {hub.categories.map((category) => (
                  <Link
                    key={category.value}
                    href={galleryHref(query, {
                      category: category.value as typeof query.category,
                      album: '',
                      page: 1,
                    })}
                    aria-current={query.category === category.value ? 'page' : undefined}
                  >
                    {category.label}
                  </Link>
                ))}
              </nav>
              {!!hub.albums.length && (
                <form
                  action="/gallery"
                  method="get"
                  className="gallery-filter"
                  aria-label="Filter gallery albums"
                >
                  <FormField id="gallery-search" label="Search albums and photographs">
                    <TextField
                      id="gallery-search"
                      type="search"
                      name="q"
                      maxLength={100}
                      defaultValue={query.q}
                      placeholder="Album, subject or caption"
                    />
                  </FormField>
                  <FormField id="gallery-album" label="Choose an album">
                    <Select id="gallery-album" name="album" defaultValue={query.album}>
                      <option value="">All albums</option>
                      {hub.albums
                        .filter((v) => !query.category || v.category === query.category)
                        .map((album) => (
                          <option value={album.slug} key={album.slug}>
                            {album.title}
                          </option>
                        ))}
                    </Select>
                  </FormField>
                  {query.category && <input type="hidden" name="category" value={query.category} />}
                  {query.limit !== 12 && <input type="hidden" name="limit" value={query.limit} />}
                  <Button nativeSubmit type="submit" appearance="institutional">
                    View album
                  </Button>
                  {filtered && (
                    <Link href="/gallery" className="text-link">
                      Clear filters
                    </Link>
                  )}
                </form>
              )}
            </>
          )}
          {hub && query.q && (
            <nav className="album-matches" aria-label="Matching albums">
              {hub.matchingAlbums.map((album) => (
                <Link key={album.slug} href={`/gallery/${album.slug}`} className="text-link">
                  {album.title} <ArrowUpRight size={16} aria-hidden />
                </Link>
              ))}
            </nav>
          )}
          {!!hub?.albums.length && (
            <details className="gallery-albums">
              <summary>Browse {hub.albums.length} albums</summary>
              <ul>
                {hub.albums.map((album) => (
                  <li key={album.slug}>
                    <Link href={`/gallery/${album.slug}`} className="gallery-album-link">
                      <div className="card-media">
                        <ImageWrapper
                          {...album.image}
                          sizes="(max-width: 639px) 96px, (max-width: 1023px) 50vw, 25vw"
                          retryable={false}
                        />
                      </div>
                      <span className="gallery-album-label">
                        <span className="gallery-album-title">{album.title}</span>
                        <span>
                          {album.count} {album.count === 1 ? 'photograph' : 'photographs'}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {!hub ? (
            <RetryPanel title="The gallery is temporarily unavailable" />
          ) : hub.items.length ? (
            <>
              <div id="gallery-grid-start" tabIndex={-1} className="news-results-heading">
                <h2>
                  {query.album
                    ? (hub.albums.find((v) => v.slug === query.album)?.title ?? 'Photographs')
                    : 'A collection of moments.'}
                </h2>
                <p>
                  {hub.total} {hub.total === 1 ? 'photograph' : 'photographs'}
                </p>
              </div>
              <GalleryGrid
                key={`${query.category}-${query.album}-${hub.page}`}
                photos={hub.items}
              />
              {hub.pages > 1 && (
                <Pagination
                  page={hub.page}
                  pages={hub.pages}
                  href={(page) => galleryHref(query, { page })}
                />
              )}
            </>
          ) : (
            <div className="gallery-empty">
              <Camera size={40} strokeWidth={1} aria-hidden />
              <EmptyState
                headingLevel={2}
                title={
                  filtered
                    ? 'No photographs match these filters.'
                    : 'The gallery is being prepared.'
                }
                action={
                  <Button asChild variant="secondary" appearance="institutional">
                    <Link href={filtered ? '/gallery' : '/contact'}>
                      {filtered ? 'View all photographs' : 'Contact the college'}
                    </Link>
                  </Button>
                }
              >
                {filtered
                  ? 'Choose another album or clear your filters.'
                  : 'College photographs will appear here after their captions and permissions are confirmed.'}
              </EmptyState>
            </div>
          )}
          <div className="news-contact">
            <h3>Explore more of Scott.</h3>
            <p>Read college updates or get in touch with a campus question.</p>
            <div className="editor-actions">
              <Link href="/news" className="text-link">
                News & announcements <ArrowUpRight size={18} aria-hidden />
              </Link>
              <Link href="/contact" className="text-link">
                Contact the college <ArrowUpRight size={18} aria-hidden />
              </Link>
            </div>
          </div>
        </ReactiveCollection>
      </SectionContainer>
    </>
  );
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return collectionMetadata(baseMetadata, await searchParams);
}
