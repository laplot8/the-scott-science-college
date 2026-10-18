import Link from 'next/link';
import { Breadcrumbs } from '@/components/ui/primitives';
import { RetryPanel } from '@/components/ui/site-feedback';
import { getLegal } from '@/repositories/legal';
import { pageMetadata } from '@/lib/seo';
export async function legalMetadata(kind: 'privacy' | 'terms') {
  let approved = false;
  try {
    approved = (await getLegal(kind)).approved;
  } catch {}
  return {
    ...pageMetadata(
      kind === 'privacy' ? 'Website Privacy Policy' : 'Website Terms of Use',
      kind === 'privacy'
        ? 'How the website handles inquiries, applications, tickets, private uploads and editorial authentication.'
        : 'Website use, submissions, media permissions, external links and information accuracy.',
      `/${kind}`,
    ),
    ...(!approved ? { robots: { index: false, follow: true } } : {}),
  };
}
export async function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  let data: Awaited<ReturnType<typeof getLegal>> | null;
  try {
    data = await getLegal(kind);
  } catch {
    data = null;
  }
  return (
    <article id="top" className="shell page-content legal-page">
      <Breadcrumbs items={[{ label: kind === 'privacy' ? 'Privacy policy' : 'Terms of use' }]} />
      <p className="eyebrow">Website information</p>
      <h1>
        {data?.content?.title ??
          (kind === 'privacy' ? 'Website Privacy Policy' : 'Website Terms of Use')}
      </h1>
      {data === null ? (
        <RetryPanel title="Policy information is temporarily unavailable" />
      ) : !data.content ? (
        <>
          <p className="notice">
            This final website document is awaiting institutional approval. This page does not
            present an unapproved draft as college policy.
          </p>
          <p>
            <Link href="/contact">
              Ask about website privacy and confidential contact arrangements
            </Link>
            .
          </p>
        </>
      ) : (
        <>
          {!data.approved && (
            <aside className="notice" aria-label="Draft policy notice">
              <strong>Local draft — requires institutional legal review.</strong>
              <p>
                This text is not an approved college document. Management must confirm its accuracy
                and applicable review requirements before launch.
              </p>
            </aside>
          )}
          <p className="prose">{data.content.introduction}</p>
          <dl className="legal-revision">
            <dt>Revision</dt>
            <dd>{data.content.revisionLabel}</dd>
            {data.content.effectiveDate && (
              <>
                <dt>Confirmed effective date</dt>
                <dd>
                  <time dateTime={data.content.effectiveDate}>{data.content.effectiveDate}</time>
                </dd>
              </>
            )}
            {data.content.revisedDate && (
              <>
                <dt>Confirmed revised date</dt>
                <dd>
                  <time dateTime={data.content.revisedDate}>{data.content.revisedDate}</time>
                </dd>
              </>
            )}
          </dl>
          <div className="legal-layout">
            <nav className="legal-toc" aria-label="On this page">
              <h2>On this page</h2>
              <ol>
                {data.content.sections.map((section) => (
                  <li key={section.id}>
                    <Link href={`#${section.id}`}>{section.title}</Link>
                  </li>
                ))}
              </ol>
            </nav>
            <div className="legal-body">
              {data.content.sections.map((section) => (
                <section id={section.id} key={section.id} tabIndex={-1}>
                  <h2>{section.title}</h2>
                  {section.body.split(/\n\n+/).map((paragraph, index) => (
                    <p key={index} className="preserve-lines">
                      {paragraph}
                    </p>
                  ))}
                </section>
              ))}
              <p>
                For questions, use <Link href="/contact">Contact</Link> or{' '}
                <Link href="/report-a-problem">report a website issue</Link>.
              </p>
              <Link href="#top">Back to top</Link>
            </div>
          </div>
        </>
      )}
    </article>
  );
}
export const privacyMetadata = () => legalMetadata('privacy');
export const PrivacyPage = () => LegalPage({ kind: 'privacy' });
export const termsMetadata = () => legalMetadata('terms');
export const TermsPage = () => LegalPage({ kind: 'terms' });
