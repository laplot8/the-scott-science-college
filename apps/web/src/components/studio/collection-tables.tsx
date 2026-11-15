'use client';

import Link from 'next/link';
import { StudioDataTable, type Column } from './studio-data-table';
import { StudioStatusBadge } from './studio-status-badge';
import { Button } from '@/components/ui/button';

// --- News Desk Table ---
export interface NewsItemDto {
  id: string;
  title: string;
  slug: string;
  state: string;
  developmentOnly: boolean;
  publishedAt?: string | null;
  updatedAt?: string | null;
  newsType?: string;
  featured?: boolean;
}

export function NewsDeskTable({ items }: { items: NewsItemDto[] }) {
  const columns: Column<NewsItemDto>[] = [
    {
      key: 'title',
      header: 'Article Title & Slug',
      render: (item) => (
        <div>
          <Link
            href={`/studio/news/${item.id}`}
            style={{ fontWeight: 600, color: 'var(--studio-navy)', textDecoration: 'none' }}
          >
            {item.title}
          </Link>
          <div style={{ fontSize: '0.78rem', color: 'var(--studio-text-subtle)', marginTop: 2 }}>
            /news/{item.slug}
            {item.featured && (
              <span
                style={{
                  marginLeft: 8,
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  color: '#b45309',
                  background: '#fef3c7',
                  padding: '2px 6px',
                  borderRadius: 4,
                }}
              >
                ★ Featured
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      width: '140px',
      render: (item) => (
        <span
          style={{
            fontSize: '0.78rem',
            padding: '3px 8px',
            borderRadius: 6,
            background: '#f1f5f9',
            color: 'var(--studio-text-muted)',
            fontWeight: 500,
            textTransform: 'capitalize',
          }}
        >
          {(item.newsType || 'college-news').replace('-', ' ')}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      width: '160px',
      render: (item) => {
        const isScheduled =
          item.state === 'published' &&
          !!item.publishedAt &&
          new Date(item.publishedAt).getTime() > Date.now();
        return (
          <StudioStatusBadge
            state={item.state}
            developmentOnly={item.developmentOnly}
            isScheduled={isScheduled}
          />
        );
      },
    },
    {
      key: 'date',
      header: 'Publication Date',
      width: '150px',
      render: (item) => (
        <span style={{ fontSize: '0.82rem', color: 'var(--studio-text-muted)' }}>
          {item.publishedAt
            ? new Intl.DateTimeFormat('en-PK', {
                dateStyle: 'medium',
                timeZone: 'Asia/Karachi',
              }).format(new Date(item.publishedAt))
            : 'Unscheduled'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      width: '140px',
      render: (item) => (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <Button asChild size="sm" variant="outline">
            <Link href={`/studio/news/${item.id}`}>Edit</Link>
          </Button>
          <Button asChild size="sm" variant="text">
            <Link
              href={`/news/${item.slug}`}
              target="_blank"
              rel="noreferrer"
              title="Preview public article"
              style={{ padding: '0 8px' }}
            >
              ↗
            </Link>
          </Button>
        </div>
      ),
    },
  ];

  return (
    <StudioDataTable<NewsItemDto>
      title="All News Articles"
      description="Manage drafts, schedules, and public releases."
      createHref="/studio/news/new"
      createLabel="Create Article"
      viewPublicHref="/news"
      viewPublicLabel="View Public News"
      items={items}
      columns={columns}
      keyExtractor={(item) => item.id}
      searchFilter={(item, q) =>
        item.title.toLowerCase().includes(q) || item.slug.toLowerCase().includes(q)
      }
      statusExtractor={(item) => item.state}
      emptyTitle="No news articles found"
      emptyDescription="Create your first article draft to begin."
    />
  );
}

// --- Program Desk Table ---
export interface ProgramItemDto {
  id: string;
  title: string;
  slug: string;
  state: string;
  developmentOnly: boolean;
  category?: string;
  intakeStatus?: string;
  updatedAt?: string | null;
}

export function ProgramDeskTable({ items }: { items: ProgramItemDto[] }) {
  const columns: Column<ProgramItemDto>[] = [
    {
      key: 'title',
      header: 'Program Title & Slug',
      render: (item) => (
        <div>
          <Link
            href={`/studio/programs/${item.id}`}
            style={{ fontWeight: 600, color: 'var(--studio-navy)', textDecoration: 'none' }}
          >
            {item.title}
          </Link>
          <div style={{ fontSize: '0.78rem', color: 'var(--studio-text-subtle)', marginTop: 2 }}>
            /academics · {item.slug}
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      width: '150px',
      render: (item) => (
        <span
          style={{
            fontSize: '0.78rem',
            padding: '3px 8px',
            borderRadius: 6,
            background: '#e0f2fe',
            color: '#0369a1',
            fontWeight: 500,
            textTransform: 'capitalize',
          }}
        >
          {item.category || 'Uncategorized'}
        </span>
      ),
    },
    {
      key: 'intake',
      header: 'Intake Status',
      width: '130px',
      render: (item) => {
        const intake = item.intakeStatus || 'unknown';
        const isAdmissionOpen = intake === 'open';
        return (
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              padding: '2px 8px',
              borderRadius: 4,
              background: isAdmissionOpen ? '#dcfce7' : '#f1f5f9',
              color: isAdmissionOpen ? '#15803d' : '#64748b',
              textTransform: 'capitalize',
            }}
          >
            {intake}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      width: '150px',
      render: (item) => (
        <StudioStatusBadge state={item.state} developmentOnly={item.developmentOnly} />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      width: '130px',
      render: (item) => (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <Button asChild size="sm" variant="outline">
            <Link href={`/studio/programs/${item.id}`}>Edit</Link>
          </Button>
          <Button asChild size="sm" variant="text">
            <Link
              href="/academics"
              target="_blank"
              rel="noreferrer"
              title="View on Academics page"
              style={{ padding: '0 8px' }}
            >
              ↗
            </Link>
          </Button>
        </div>
      ),
    },
  ];

  return (
    <StudioDataTable<ProgramItemDto>
      title="Academic Offerings"
      description="Publish college-verified degree programs, prerequisites, and syllabi."
      createHref="/studio/programs/new"
      createLabel="Create Program"
      viewPublicHref="/academics"
      viewPublicLabel="View Academics"
      items={items}
      columns={columns}
      keyExtractor={(item) => item.id}
      searchFilter={(item, q) =>
        item.title.toLowerCase().includes(q) || item.slug.toLowerCase().includes(q)
      }
      statusExtractor={(item) => item.state}
      emptyTitle="No programs found"
      emptyDescription="Create a draft to begin a verified academic offering."
    />
  );
}

// --- Gallery Desk Table ---
export interface GalleryAlbumDto {
  id: string;
  title: string;
  slug: string;
  state: string;
  developmentOnly: boolean;
  category?: string;
  eventDate?: string | null;
  updatedAt?: string | null;
}

export function GalleryDeskTable({ items }: { items: GalleryAlbumDto[] }) {
  const columns: Column<GalleryAlbumDto>[] = [
    {
      key: 'title',
      header: 'Album Title & Slug',
      render: (item) => (
        <div>
          <Link
            href={`/studio/gallery/${item.id}`}
            style={{ fontWeight: 600, color: 'var(--studio-navy)', textDecoration: 'none' }}
          >
            {item.title}
          </Link>
          <div style={{ fontSize: '0.78rem', color: 'var(--studio-text-subtle)', marginTop: 2 }}>
            /gallery/{item.slug}
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      width: '130px',
      render: (item) => (
        <span
          style={{
            fontSize: '0.78rem',
            padding: '3px 8px',
            borderRadius: 6,
            background: '#f1f5f9',
            color: 'var(--studio-text-muted)',
            fontWeight: 500,
            textTransform: 'capitalize',
          }}
        >
          {item.category || 'Other'}
        </span>
      ),
    },
    {
      key: 'eventDate',
      header: 'Event Date',
      width: '140px',
      render: (item) => (
        <span style={{ fontSize: '0.82rem', color: 'var(--studio-text-muted)' }}>
          {item.eventDate
            ? new Intl.DateTimeFormat('en-PK', {
                dateStyle: 'medium',
                timeZone: 'Asia/Karachi',
              }).format(new Date(item.eventDate))
            : '—'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      width: '150px',
      render: (item) => (
        <StudioStatusBadge state={item.state} developmentOnly={item.developmentOnly} />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      width: '140px',
      render: (item) => (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <Button asChild size="sm" variant="outline">
            <Link href={`/studio/gallery/${item.id}`}>Edit</Link>
          </Button>
          <Button asChild size="sm" variant="text">
            <Link
              href={`/gallery/${item.slug}`}
              target="_blank"
              rel="noreferrer"
              title="View public gallery"
              style={{ padding: '0 8px' }}
            >
              ↗
            </Link>
          </Button>
        </div>
      ),
    },
  ];

  return (
    <StudioDataTable<GalleryAlbumDto>
      title="Photo Albums"
      description="Curate college events, sports days, campus ceremonies, and exhibitions."
      createHref="/studio/gallery/new"
      createLabel="Create Album"
      viewPublicHref="/gallery"
      viewPublicLabel="View Public Gallery"
      items={items}
      columns={columns}
      keyExtractor={(item) => item.id}
      searchFilter={(item, q) =>
        item.title.toLowerCase().includes(q) || item.slug.toLowerCase().includes(q)
      }
      statusExtractor={(item) => item.state}
      emptyTitle="No albums found"
      emptyDescription="Create an album draft to start adding approved campus photography."
    />
  );
}

// --- Directory Desk Table ---
export interface DirectoryItemDto {
  id: string;
  title: string;
  slug: string;
  state: string;
  kind: 'faculty' | 'vacancies';
  updatedAt?: string | null;
}

export function DirectoryDeskTable({
  items,
  kind,
}: {
  items: DirectoryItemDto[];
  kind: 'faculty' | 'vacancies';
}) {
  const isFaculty = kind === 'faculty';
  const label = isFaculty ? 'Faculty Profile' : 'Career Vacancy';
  const publicHref = isFaculty ? '/faculty' : '/careers';

  const columns: Column<DirectoryItemDto>[] = [
    {
      key: 'title',
      header: `${label} Title`,
      render: (item) => (
        <div>
          <Link
            href={`/studio/directory/${kind}/${item.id}`}
            style={{ fontWeight: 600, color: 'var(--studio-navy)', textDecoration: 'none' }}
          >
            {item.title}
          </Link>
          <div style={{ fontSize: '0.78rem', color: 'var(--studio-text-subtle)', marginTop: 2 }}>
            {publicHref} · {item.slug}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      width: '160px',
      render: (item) => <StudioStatusBadge state={item.state} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      width: '140px',
      render: (item) => (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <Button asChild size="sm" variant="outline">
            <Link href={`/studio/directory/${kind}/${item.id}`}>Edit</Link>
          </Button>
          <Button asChild size="sm" variant="text">
            <Link
              href={publicHref}
              target="_blank"
              rel="noreferrer"
              title="View on public page"
              style={{ padding: '0 8px' }}
            >
              ↗
            </Link>
          </Button>
        </div>
      ),
    },
  ];

  return (
    <StudioDataTable<DirectoryItemDto>
      title={isFaculty ? 'Faculty Directory' : 'Career Vacancies'}
      description={
        isFaculty
          ? 'Manage academic appointments, qualifications, and faculty leadership.'
          : 'Publish active job openings, recruitment criteria, and application details.'
      }
      createHref={`/studio/directory/${kind}/new`}
      createLabel={`Create ${isFaculty ? 'Profile' : 'Vacancy'}`}
      viewPublicHref={publicHref}
      viewPublicLabel={isFaculty ? 'View Faculty' : 'View Careers'}
      items={items}
      columns={columns}
      keyExtractor={(item) => item.id}
      searchFilter={(item, q) =>
        item.title.toLowerCase().includes(q) || item.slug.toLowerCase().includes(q)
      }
      statusExtractor={(item) => item.state}
      emptyTitle={`No ${isFaculty ? 'faculty profiles' : 'vacancies'} found`}
      emptyDescription={`Create a draft to begin a verified ${label.toLowerCase()}.`}
    />
  );
}
