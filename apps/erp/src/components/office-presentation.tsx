import type { ReactNode } from 'react';
import Link from 'next/link';
import { WorkspaceIcon } from './workspace-icon';
import '../app/office-premium.css';

export type OfficeView = { id: string; label: string; icon: string };

export function OfficeViews({
  label,
  views,
  current,
  href,
}: {
  label: string;
  views: readonly OfficeView[];
  current: string;
  href: (id: string) => string;
}) {
  return (
    <nav className="office-nav" aria-label={label}>
      {views.map(({ id, label: text, icon }) => (
        <Link
          key={id}
          href={href(id)}
          prefetch={false}
          aria-current={id === current ? 'page' : undefined}
        >
          <WorkspaceIcon href={icon} />
          {text}
        </Link>
      ))}
    </nav>
  );
}

export function OfficeEmpty({
  icon,
  title,
  children,
}: {
  icon: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="office-empty">
      <span className="office-icon">
        <WorkspaceIcon href={icon} />
      </span>
      <div>
        <strong>{title}</strong>
        {children && <p>{children}</p>}
      </div>
    </div>
  );
}

export function officeDateTime(value: string) {
  return (
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Karachi',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value)) + ' PKT'
  );
}

export function OfficeTime({ value }: { value: string }) {
  return <time dateTime={value}>{officeDateTime(value)}</time>;
}

export function OfficeBadge({
  label,
  tone = 'pending',
}: {
  label: string;
  tone?: 'positive' | 'negative' | 'pending';
}) {
  return <span className={`state-badge state-${tone}`}>{label}</span>;
}
