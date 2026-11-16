import Link from 'next/link';
import {
  cloneElement,
  isValidElement,
  type ComponentProps,
  type ReactNode,
  type ReactElement,
} from 'react';
import { ArrowUpRight, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ContentCard } from '@/lib/content/contracts';
import { Button } from './button';
import { CardMedia } from './card-media';
import { AcademicProgramCard } from '@/components/sections/program-card';
export const TextField = (p: ComponentProps<'input'>) => (
  <input {...p} className={cn('field', p.className)} />
);
export const Textarea = (p: ComponentProps<'textarea'>) => (
  <textarea {...p} className={cn('field', p.className)} />
);
export const Select = (p: ComponentProps<'select'>) => (
  <select {...p} className={cn('field', p.className)} />
);
export const Checkbox = (p: ComponentProps<'input'>) => (
  <input {...p} type="checkbox" className={cn('checkbox', p.className)} />
);
export const FileUpload = (p: Omit<ComponentProps<'input'>, 'type'>) => (
  <input {...p} type="file" className={cn('field', p.className)} />
);
export function RequiredIndicator({ className }: { className?: string }) {
  return (
    <span className={cn('required-indicator', className)} aria-hidden="true">
      *
    </span>
  );
}
export function RequiredNote({ className }: { className?: string }) {
  return (
    <p className={cn('required-note', className)}>
      Fields marked <RequiredIndicator /> are required.
    </p>
  );
}
export function FormField({
  id,
  label,
  hint,
  error,
  required,
  className,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const isRequired =
    required ??
    (isValidElement(children) &&
      Boolean((children as ReactElement<{ required?: boolean }>).props?.required));

  const control = isValidElement(children)
    ? cloneElement(children as ReactElement<ComponentProps<'input'>>, {
        'aria-describedby':
          [
            (children as ReactElement<ComponentProps<'input'>>).props['aria-describedby'],
            hint ? `${id}-hint` : '',
            error ? `${id}-error` : '',
          ]
            .filter(Boolean)
            .join(' ') || undefined,
        ...(error ? { 'aria-invalid': true as const } : {}),
        ...(isRequired
          ? {
              'aria-required': true as const,
              'aria-label':
                (children as ReactElement<ComponentProps<'input'>>).props['aria-label'] ?? label,
            }
          : {}),
      })
    : children;
  return (
    <div className={cn('form-field', className)}>
      <label htmlFor={id}>
        {label}
        {isRequired && (
          <>
            {' '}
            <RequiredIndicator />
          </>
        )}
      </label>
      {control}
      {hint && (
        <p id={`${id}-hint`} className="field-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
export function SectionContainer({
  children,
  className,
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={cn('section', className)}>
      <div className="shell">{children}</div>
    </section>
  );
}
export function SectionHeading({
  eyebrow,
  title,
  description,
  href,
  linkLabel,
  actionAppearance,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
  actionAppearance?: 'institutional';
}) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {href &&
        (actionAppearance ? (
          <Button asChild appearance={actionAppearance} variant="outline">
            <Link href={href}>
              {linkLabel ?? 'Explore'}
              <ArrowUpRight size={18} aria-hidden />
            </Link>
          </Button>
        ) : (
          <Link className="text-link" href={href}>
            {linkLabel ?? 'Explore'}
            <ArrowUpRight size={18} aria-hidden />
          </Link>
        ))}
    </div>
  );
}
export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'blue' | 'success' | 'error';
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}
export function Skeleton({
  className,
  label = 'Loading content',
}: {
  className?: string;
  label?: string;
}) {
  return (
    <div role="status" className={cn('skeleton', className)}>
      <span className="sr-only">{label}</span>
    </div>
  );
}
export function EmptyState({
  title,
  children,
  action,
  headingLevel = 3,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div className="empty-state">
      <Heading>{title}</Heading>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="breadcrumbs">
      <ol>
        <li>
          <Link href="/">Home</Link>
        </li>
        {items.map((item, i) => (
          <li key={i}>
            <ChevronRight size={14} aria-hidden />
            {item.href ? (
              <Link href={item.href}>{item.label}</Link>
            ) : (
              <span aria-current="page">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
export function Pagination({
  page,
  pages,
  href,
}: {
  page: number;
  pages: number;
  href: (page: number) => string;
}) {
  return (
    <nav aria-label="Pagination" className="pagination">
      {page > 1 && (
        <Link href={href(page - 1)} rel="prev">
          Previous
        </Link>
      )}
      <span>
        Page {page} of {pages}
      </span>
      {page < pages && (
        <Link href={href(page + 1)} rel="next">
          Next
        </Link>
      )}
    </nav>
  );
}
export function FeatureCard({
  title,
  children,
  index,
}: {
  title: string;
  children: ReactNode;
  index?: string;
}) {
  return (
    <article className="feature-card">
      {index && <span className="eyebrow">{index}</span>}
      <h3>{title}</h3>
      <p>{children}</p>
    </article>
  );
}
function EditorialCard({
  item,
  href,
  kind,
}: {
  item: ContentCard;
  href: string;
  kind: 'person' | 'program' | 'news' | 'gallery';
}) {
  return (
    <article className={`editorial-card editorial-card--linked ${kind}-card`}>
      <CardMedia image={item.image} kind={kind} title={item.title} />
      <div className="card-content">
        {item.category && <p className="eyebrow">{item.category}</p>}
        {item.date && (
          <time dateTime={item.date}>
            {new Intl.DateTimeFormat('en', {
              dateStyle: 'medium',
              timeZone: 'Asia/Karachi',
            }).format(new Date(item.date))}
          </time>
        )}
        <h3>
          <Link className="editorial-card-link" href={href}>
            {item.title}
            <ArrowUpRight size={20} aria-hidden />
          </Link>
        </h3>
        {item.position && <span className="eyebrow">{item.position}</span>}
        {item.description && <p>{item.description}</p>}
      </div>
    </article>
  );
}
export const ProgramCard = ({ item }: { item: ContentCard }) => <AcademicProgramCard item={item} />;
export const NewsCard = ({ item }: { item: ContentCard }) => (
  <EditorialCard item={item} href={`/news/${item.slug}`} kind="news" />
);
export const PersonCard = ({ item }: { item: ContentCard }) => (
  <EditorialCard item={item} href="/faculty" kind="person" />
);
export const GalleryCard = ({ item }: { item: ContentCard }) => (
  <EditorialCard item={item} href={`/gallery/${item.slug}`} kind="gallery" />
);
