import Link from 'next/link';
import { ArrowUpRight, MapPin, CalendarDays } from 'lucide-react';
import type { PublicVacancy } from '@/repositories/directory';
import { employmentTypes, vacancyCategories } from '@/lib/content/directory';
export const vacancyDate = (value: string) =>
  new Intl.DateTimeFormat('en-PK', { dateStyle: 'long', timeZone: 'Asia/Karachi' }).format(
    new Date(value),
  );
export function VacancyCard({ item }: { item: PublicVacancy }) {
  return (
    <article className="vacancy-card">
      <div className="vacancy-card-meta">
        <span>{vacancyCategories[item.category]}</span>
        <span>{employmentTypes[item.employmentType]}</span>
      </div>
      <h3>
        <Link href={`/careers/${item.slug}`}>{item.title}</Link>
      </h3>
      <p>{item.summary}</p>
      <dl>
        <div>
          <dt>
            <MapPin size={16} aria-hidden /> Location
          </dt>
          <dd>{item.location}</dd>
        </div>
        <div>
          <dt>
            <CalendarDays size={16} aria-hidden /> Closing
          </dt>
          <dd>{vacancyDate(item.closesAt)} (Pakistan time)</dd>
        </div>
        <div>
          <dt>Posted</dt>
          <dd>{vacancyDate(item.publishedAt)}</dd>
        </div>
      </dl>
      <Link className="text-link" href={`/careers/${item.slug}`}>
        View vacancy <ArrowUpRight size={17} aria-hidden />
      </Link>
    </article>
  );
}
