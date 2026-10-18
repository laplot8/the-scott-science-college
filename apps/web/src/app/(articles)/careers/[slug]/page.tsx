import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getVacancy } from '@/repositories/directory';
import { vacancyCategories, employmentTypes } from '@/lib/content/directory';
import { vacancyDate } from '@/components/sections/vacancy-card';
import { Breadcrumbs } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { pageMetadata } from '@/lib/seo';
import { JobApplicationForm } from '@/components/sections/job-application-form';
import { env } from '@/lib/env';
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const item = await getVacancy((await params).slug);
  return item
    ? pageMetadata(
        item.seoTitle || item.title,
        item.seoDescription || item.summary,
        `/careers/${item.slug}`,
      )
    : { title: 'Vacancy unavailable', robots: { index: false, follow: false } };
}
export default async function VacancyDetail({ params }: Props) {
  const item = await getVacancy((await params).slug);
  if (!item) notFound();
  return (
    <article className="shell page-content vacancy-detail">
      <Breadcrumbs items={[{ label: 'Careers', href: '/careers' }, { label: item.title }]} />
      <header>
        <p className="eyebrow">
          {vacancyCategories[item.category]} · {employmentTypes[item.employmentType]}
        </p>
        <h1>{item.title}</h1>
        <p className="vacancy-lead">{item.summary}</p>
        <dl className="vacancy-facts">
          <div>
            <dt>Location</dt>
            <dd>{item.location}</dd>
          </div>
          <div>
            <dt>Posted</dt>
            <dd>{vacancyDate(item.publishedAt)}</dd>
          </div>
          <div>
            <dt>Closing</dt>
            <dd>
              {vacancyDate(item.closesAt)} ·{' '}
              {new Intl.DateTimeFormat('en-PK', {
                timeStyle: 'short',
                timeZone: 'Asia/Karachi',
              }).format(new Date(item.closesAt))}{' '}
              (Pakistan time)
            </dd>
          </div>
        </dl>
      </header>
      <section className="section">
        <h2>About this opportunity</h2>
        <p className="preserve-lines">{item.description}</p>
        {item.requirements.length > 0 && (
          <>
            <h2>Requirements</h2>
            <ul>
              {item.requirements.map((v, i) => (
                <li key={i}>{v}</li>
              ))}
            </ul>
          </>
        )}
      </section>
      <section className="vacancy-next-step">
        <h2>Your next step</h2>
        {item.applicationGuidance && <p className="preserve-lines">{item.applicationGuidance}</p>}
        <p>
          Read the role requirements, prepare a relevant resume, then submit the private application
          below before the closing time. Keep the receipt reference for correspondence.
        </p>
        <JobApplicationForm slug={item.slug} local={env().NODE_ENV !== 'production'} />
        <div className="editor-actions">
          <Button asChild>
            <Link href="/contact?category=general#inquiry">Ask about this vacancy</Link>
          </Button>
          <Link href="/careers">Back to careers</Link>
        </div>
      </section>
    </article>
  );
}
