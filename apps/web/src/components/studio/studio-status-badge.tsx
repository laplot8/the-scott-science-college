'use client';

import { CheckCircle2, Clock, FileEdit, Archive } from 'lucide-react';

export type StudioStatus = 'published' | 'draft' | 'review' | 'archived' | 'scheduled' | string;

export interface StudioStatusBadgeProps {
  status?: StudioStatus;
  state?: StudioStatus;
  scheduled?: boolean;
  isScheduled?: boolean;
  developmentOnly?: boolean;
}

export function StudioStatusBadge({
  status,
  state,
  scheduled,
  isScheduled,
  developmentOnly,
}: StudioStatusBadgeProps) {
  const norm = (status || state || '').toLowerCase();
  const sched = Boolean(scheduled || isScheduled);

  let badgeNode = (
    <span
      className="studio-badge badge-draft"
      title="Private draft — not visible on public website"
    >
      <FileEdit size={12} />
      <span>Draft</span>
    </span>
  );

  if (norm === 'published') {
    if (sched) {
      badgeNode = (
        <span className="studio-badge badge-review" title="Scheduled to publish at a future date">
          <Clock size={12} />
          <span>Scheduled</span>
        </span>
      );
    } else {
      badgeNode = (
        <span
          className="studio-badge badge-published"
          title="Approved and visible on public website"
        >
          <CheckCircle2 size={12} />
          <span>Published</span>
        </span>
      );
    }
  } else if (norm === 'review' || norm === 'in-review' || norm === 'in_review') {
    badgeNode = (
      <span className="studio-badge badge-review" title="Submitted for administrator review">
        <Clock size={12} />
        <span>In Review</span>
      </span>
    );
  } else if (norm === 'archived' || norm === 'closed') {
    badgeNode = (
      <span className="studio-badge badge-archived" title="Archived — withheld from public website">
        <Archive size={12} />
        <span>Archived</span>
      </span>
    );
  }

  if (developmentOnly) {
    return (
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        {badgeNode}
        <span
          style={{
            fontSize: '0.68rem',
            padding: '1px 5px',
            borderRadius: 4,
            background: '#fef3c7',
            color: '#b45309',
            fontWeight: 600,
          }}
          title="Marked as development-only content"
        >
          Dev
        </span>
      </div>
    );
  }

  return badgeNode;
}
