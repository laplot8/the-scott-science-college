import type { ReactNode } from 'react';
import { Breadcrumbs } from './primitives';

export function PageIntro({
  eyebrow,
  title,
  breadcrumbs,
  children,
}: {
  eyebrow?: string;
  title: string;
  breadcrumbs: { label: string; href?: string }[];
  children?: ReactNode;
}) {
  return (
    <header className="page-intro">
      <Breadcrumbs items={breadcrumbs} />
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {children && <div className="page-intro-description">{children}</div>}
    </header>
  );
}
