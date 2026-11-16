'use client';

import { useState, useMemo, type ReactNode } from 'react';
import Link from 'next/link';
import { Search, Plus, Inbox, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface Column<T> {
  key: string;
  header: string;
  render: (item: T) => ReactNode;
  width?: string;
}

interface StudioDataTableProps<T> {
  title?: string;
  description?: string;
  createHref?: string;
  createLabel?: string;
  items: T[];
  columns: Column<T>[];
  keyExtractor: (item: T) => string;
  searchFilter?: (item: T, query: string) => boolean;
  statusExtractor?: (item: T) => string;
  emptyTitle?: string;
  emptyDescription?: string;
  viewPublicHref?: string;
  viewPublicLabel?: string;
  pageSize?: number;
}

export function StudioDataTable<T>({
  title,
  description,
  createHref,
  createLabel = 'Create Record',
  items,
  columns,
  keyExtractor,
  searchFilter,
  statusExtractor,
  emptyTitle = 'No records found',
  emptyDescription = 'Get started by creating a new record.',
  viewPublicHref,
  viewPublicLabel = 'View Public Page',
  pageSize = 15,
}: StudioDataTableProps<T>) {
  const [query, setQuery] = useState('');
  const [statusTab, setStatusTab] = useState<'all' | 'published' | 'draft' | 'review' | 'archived'>(
    'all',
  );
  const [page, setPage] = useState(1);

  // Filter items by status tab and search query
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      // Status filter
      if (statusExtractor && statusTab !== 'all') {
        const itemStatus = (statusExtractor(item) || '').toLowerCase();
        if (statusTab === 'published' && itemStatus !== 'published') return false;
        if (statusTab === 'draft' && itemStatus !== 'draft') return false;
        if (statusTab === 'review' && !itemStatus.includes('review')) return false;
        if (statusTab === 'archived' && itemStatus !== 'archived' && itemStatus !== 'closed')
          return false;
      }

      // Search query filter
      if (query.trim() && searchFilter) {
        return searchFilter(item, query.trim().toLowerCase());
      }

      return true;
    });
  }, [items, query, statusTab, searchFilter, statusExtractor]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pagedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, currentPage, pageSize]);

  return (
    <div className="studio-card">
      {(title || createHref) && (
        <div className="studio-card-header">
          <div className="studio-card-title-group">
            {title && <h2>{title}</h2>}
            {description && <p>{description}</p>}
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            {viewPublicHref && (
              <Button asChild variant="outline" size="sm">
                <Link href={viewPublicHref} target="_blank" rel="noreferrer">
                  {viewPublicLabel} ↗
                </Link>
              </Button>
            )}

            {createHref && (
              <Button asChild size="sm">
                <Link href={createHref}>
                  <Plus size={16} style={{ marginRight: 6 }} />
                  <span>{createLabel}</span>
                </Link>
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Toolbar: Search & Status Filters */}
      <div className="studio-table-toolbar">
        {searchFilter ? (
          <div className="studio-search-bar">
            <Search size={16} className="studio-search-icon" />
            <input
              type="text"
              className="studio-search-input"
              placeholder="Search records..."
              aria-label="Search table records"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>
        ) : (
          <div />
        )}

        {statusExtractor && (
          <div className="studio-filter-tabs" role="tablist">
            {(['all', 'published', 'draft', 'review', 'archived'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={statusTab === tab}
                className={`studio-filter-tab ${statusTab === tab ? 'active' : ''}`}
                onClick={() => {
                  setStatusTab(tab);
                  setPage(1);
                }}
              >
                {tab === 'all'
                  ? 'All'
                  : tab === 'review'
                    ? 'In Review'
                    : tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Table content */}
      <div className="studio-table-container">
        {pagedItems.length === 0 ? (
          <div style={{ padding: '48px 24px', textAlign: 'center' }}>
            <Inbox
              size={40}
              style={{ color: 'var(--studio-text-subtle)', margin: '0 auto 12px' }}
            />
            <h3 style={{ margin: '0 0 6px', color: 'var(--studio-navy)', fontSize: '1.05rem' }}>
              {emptyTitle}
            </h3>
            <p
              role="status"
              style={{ margin: 0, color: 'var(--studio-text-muted)', fontSize: '0.86rem' }}
            >
              {query || statusTab !== 'all'
                ? 'No records match your active filters.'
                : emptyDescription}
            </p>
            {(query || statusTab !== 'all') && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setQuery('');
                  setStatusTab('all');
                  setPage(1);
                }}
              >
                Clear search and filters
              </Button>
            )}
          </div>
        ) : (
          <table className="studio-table">
            <thead>
              <tr>
                {columns.map((col) => (
                  <th key={col.key} style={col.width ? { width: col.width } : undefined}>
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pagedItems.map((item) => (
                <tr key={keyExtractor(item)}>
                  {columns.map((col) => (
                    <td key={col.key}>{col.render(item)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Keep the result count visible even when no pagination is needed. */}
      {totalPages === 1 && filteredItems.length > 0 && (
        <p
          role="status"
          style={{ padding: '8px 24px', color: 'var(--studio-text-muted)', fontSize: '0.82rem' }}
        >
          Showing {filteredItems.length} of {items.length} records
        </p>
      )}
      {/* Pagination Bar */}
      {totalPages > 1 && (
        <div
          style={{
            padding: '12px 24px',
            borderTop: '1px solid var(--studio-border)',
            background: '#fafbfc',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: '0.82rem',
            color: 'var(--studio-text-muted)',
          }}
        >
          <span>
            Showing {(currentPage - 1) * pageSize + 1}–
            {Math.min(currentPage * pageSize, filteredItems.length)} of {filteredItems.length}{' '}
            records
          </span>

          <div style={{ display: 'flex', gap: 6 }}>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
            >
              <ChevronLeft size={16} />
              <span>Previous</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
            >
              <span>Next</span>
              <ChevronRight size={16} />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
