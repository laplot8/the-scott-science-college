import Link from 'next/link';
import { ReactiveCollection } from '@/components/sections/reactive-collection';
import { AdmissionsActions } from '@/components/sections/admissions-actions';
import {
  ArrowUpRight,
  ArrowRight,
  Check,
  CircleHelp,
  FileCheck2,
  MessageSquare,
  ShieldCheck,
} from 'lucide-react';
import { getAdmissions, type PublicAdmissions } from '@/repositories/admissions';
import { admissionsLabels, admissionInquiryHref } from '@/lib/content/admissions';
import { intakeLabels, programCategories } from '@/lib/content/programs';
import { pageMetadata } from '@/lib/seo';
import { env } from '@/lib/env';
import { Breadcrumbs, EmptyState, Select } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { ImageWrapper } from '@/components/ui/image-wrapper';
import { Accordion } from '@/components/ui/accordion';
import { RetryPanel } from '@/components/ui/site-feedback';
import { AcademicGraphic } from '@/components/sections/academic-graphic';
import { getSourceMedia } from '@/repositories/source-media';
import { programListingHref } from '@/lib/content/program-presentation';
export const metadata = pageMetadata(
  'Admissions guide',
  'Explore confirmed programs, check current intake and prepare your questions for The Scott Science College admissions team.',
  '/admissions',
);
const guidance = [
  {
    title: 'Explore your direction',
    description: 'Read the program information and note the subjects you are interested in.',
  },
  {
    title: 'Confirm the requirements',
    description:
      'Ask the college about current intake, eligibility and the documents you would need.',
  },
  {
    title: 'Agree your next step',
    description:
      'Confirm how to apply and how the college will contact you before sharing application documents.',
  },
];
export default async function Admissions({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const media = await getSourceMedia();
  let data: PublicAdmissions;
  try {
    data = await getAdmissions();
  } catch {
    return (
      <div className="shell page-content">
        <Breadcrumbs items={[{ label: 'Admissions' }]} />
        <h1>Admissions guide.</h1>
        <RetryPanel title="Admissions information is temporarily unavailable">
          Please try loading this page again, or send the college a question.
        </RetryPanel>
        <AdmissionsActions
          inquiryHref={admissionInquiryHref()}
          applyHref="/admissions/apply"
          availability="unknown"
        />
      </div>
    );
  }
  const { content, status, programs, image } = data;
  const admissionsHeroImage = image ?? media.campusEvent ?? media.courtyard ?? media.community;
  const selected =
    typeof query.program === 'string' ? programs.find((v) => v.slug === query.program) : undefined;
  const inquiry = admissionInquiryHref(selected?.slug),
    apply = `/admissions/apply${selected ? `?program=${selected.slug}` : ''}`;
  // Presentation follows the existing apply route's gates; that route still enforces them.
  const onlineApplicationsAvailable = Boolean(
    status === 'open' &&
    content?.applicationPolicy.enabled &&
    programs.some((program) => program.intakeStatus === 'open'),
  );
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'Admissions guide',
    description: 'Program information and admissions guidance at The Scott Science College.',
    url: new URL('/admissions', env().APP_URL).href,
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
      <section className="admissions-hero">
        <div className="shell">
          <Breadcrumbs items={[{ label: 'Admissions' }]} />
          <div className="admissions-hero-grid">
            <div>
              <p className="eyebrow">Your next chapter at Scott</p>
              <h1>
                A little curiosity.
                <br />A new beginning.
              </h1>
              <p className="admissions-lead">
                {content?.introduction ||
                  'Thinking about studying at The Scott Science College? Explore your options, ask your questions and take the next step with clarity.'}
              </p>
              <p className="admissions-current-status">
                Current intake: <a href="#intake-title">{admissionsLabels[status]}</a>
              </p>
              <AdmissionsActions
                inquiryHref={inquiry}
                applyHref={apply}
                availability={onlineApplicationsAvailable ? 'available' : 'unavailable'}
              />
            </div>
            <div className="admissions-visual">
              {admissionsHeroImage ? (
                <figure>
                  <ImageWrapper
                    {...admissionsHeroImage}
                    priority
                    sizes="(max-width: 767px) calc(100vw - 40px), 42vw"
                  />
                  <figcaption>
                    {[
                      image
                        ? content?.imageCaption
                        : 'Student life at The Scott Science College, Wahndo.',
                      admissionsHeroImage.credit,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </figcaption>
                </figure>
              ) : (
                <>
                  <AcademicGraphic />
                  <p className="illustration-label">An illustration of discovery</p>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
      <div className="shell">
        <section className={`admissions-status status-${status}`} aria-labelledby="intake-title">
          <CircleHelp size={26} strokeWidth={1.3} aria-hidden />
          <div>
            <p className="eyebrow">Current intake</p>
            <h2 id="intake-title">{admissionsLabels[status]}</h2>
            <p>
              {content?.statusNote ||
                (status === 'open'
                  ? 'Check the program-specific intake and entry requirements before making your next step.'
                  : status === 'closed'
                    ? 'Applications are not being accepted for the current intake. Ask the college about future opportunities.'
                    : 'Intake dates and entry requirements have not yet been confirmed for publication. The college can help you check your options.')}
            </p>
            {content?.opensAt && (
              <p>
                Opening:{' '}
                {new Intl.DateTimeFormat('en-PK', {
                  dateStyle: 'long',
                  timeStyle: 'short',
                  timeZone: 'Asia/Karachi',
                }).format(new Date(content.opensAt))}{' '}
                (Pakistan time)
              </p>
            )}
            {content?.closesAt && (
              <p>
                Closing:{' '}
                {new Intl.DateTimeFormat('en-PK', {
                  dateStyle: 'long',
                  timeStyle: 'short',
                  timeZone: 'Asia/Karachi',
                }).format(new Date(content.closesAt))}{' '}
                (Pakistan time)
              </p>
            )}
          </div>
          <Link className="text-link" href={inquiry}>
            Confirm with admissions <ArrowUpRight size={17} aria-hidden />
          </Link>
        </section>
      </div>
      <nav className="shell admissions-section-nav" aria-label="Admissions guide sections">
        <a href="#choose-program">Programs</a>
        <a href="#requirements">Requirements</a>
        <a href="#your-steps">Your next steps</a>
        <a href="#admissions-faq">Questions</a>
      </nav>
      <section id="choose-program" className="shell section" aria-labelledby="choose-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Start with your interests</p>
            <h2 id="choose-title">Find a direction that feels like you.</h2>
          </div>
          <Link className="text-link" href="/academics">
            All programs <ArrowUpRight size={17} aria-hidden />
          </Link>
        </div>
        <ReactiveCollection
          summary={selected ? `${selected.title} selected` : 'Choose a published program'}
        >
          <div className="admissions-chooser">
            <div>
              <p>
                Published programs are listed here. An offering and an open intake are separate:
                always check availability for the program you choose.
              </p>
              {programs.length ? (
                <form action="/admissions" method="get" className="admissions-program-form">
                  <label htmlFor="admissions-program">Choose a program</label>
                  <Select
                    id="admissions-program"
                    name="program"
                    defaultValue={selected?.slug ?? ''}
                    required
                  >
                    <option value="" disabled>
                      Select a published program
                    </option>
                    {programs.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.title}
                      </option>
                    ))}
                  </Select>
                  <Button nativeSubmit type="submit" variant="outline">
                    Explore this program <ArrowRight size={17} aria-hidden />
                  </Button>
                </form>
              ) : (
                <EmptyState
                  title="Program details are being confirmed"
                  action={<Link href={inquiry}>Ask about current offerings</Link>}
                >
                  The college can confirm which programs are currently offered.
                </EmptyState>
              )}
              {query.program && !selected && (
                <p className="notice">
                  That program is not currently available in the published list. Choose another
                  program or ask the college.
                </p>
              )}
            </div>
            <div className="admissions-selected">
              {selected ? (
                <>
                  <p className="eyebrow">{programCategories[selected.category]}</p>
                  <h3>{selected.title}</h3>
                  <p>{selected.summary || 'Ask the college about this program.'}</p>
                  <dl className="program-facts">
                    <div>
                      <dt>Program intake</dt>
                      <dd>
                        {status === 'unknown'
                          ? admissionsLabels.unknown
                          : status === 'closed'
                            ? admissionsLabels.closed
                            : intakeLabels[selected.intakeStatus]}
                      </dd>
                    </div>
                  </dl>
                  <Link className="text-link" href={programListingHref(selected)}>
                    View programs <ArrowUpRight size={17} aria-hidden />
                  </Link>
                  <Button asChild>
                    <Link href={inquiry}>Ask about this program</Link>
                  </Button>
                </>
              ) : (
                <>
                  <MessageSquare size={34} strokeWidth={1} aria-hidden />
                  <h3>Still exploring?</h3>
                  <p>
                    Tell the college what you enjoy studying. Ask about the options, subject
                    combinations and entry requirements that matter to you.
                  </p>
                  <Button asChild variant="outline">
                    <Link href={inquiry}>Talk to the college</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </ReactiveCollection>
      </section>
      <section
        id="requirements"
        className="admissions-requirements section"
        aria-labelledby="requirements-title"
      >
        <div className="shell admissions-two-column">
          <div>
            <p className="eyebrow">Before you prepare</p>
            <h2 id="requirements-title">
              A clear start.
              <br />
              Fewer unknowns.
            </h2>
            <h3>Eligibility</h3>
            <p className="preserve-lines">
              {content?.eligibilityNote ||
                'Entry requirements depend on the program. Confirm the current criteria with the college before applying.'}
            </p>
            <Link className="text-link" href={inquiry}>
              Ask about eligibility <ArrowUpRight size={17} aria-hidden />
            </Link>
          </div>
          <div className="admissions-checklist">
            <FileCheck2 size={30} strokeWidth={1} aria-hidden />
            <h3>
              {content?.documents.length
                ? 'Your document checklist'
                : 'Confirm your document checklist'}
            </h3>
            {content?.documents.length ? (
              <ul>
                {content.documents.map((document, index) => (
                  <li key={index}>
                    <Check size={17} aria-hidden />
                    <span>{document}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <>
                <p>A confirmed document list has not been published. Ask the college:</p>
                <ul>
                  {[
                    'Which academic records are needed for my program?',
                    'Which copies or originals should I prepare?',
                    'How can I share documents securely?',
                  ].map((text) => (
                    <li key={text}>
                      <CircleHelp size={17} aria-hidden />
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="small-copy">
              Please keep identity documents, private marksheets and financial information out of
              the general inquiry form.
            </p>
          </div>
        </div>
      </section>
      <section id="your-steps" className="shell section" aria-labelledby="steps-title">
        <p className="eyebrow">One step at a time</p>
        <h2 id="steps-title">
          {content?.steps.length
            ? 'Your admissions journey.'
            : 'Make your next step an informed one.'}
        </h2>
        {!content?.steps.length && (
          <p className="admissions-section-intro">
            Use these questions to prepare. Confirm the college’s current application process before
            you apply.
          </p>
        )}
        <ol className="admissions-steps">
          {(content?.steps.length ? content.steps : guidance).map((step, index) => (
            <li key={index}>
              <span className="step-number" aria-hidden>
                {String(index + 1).padStart(2, '0')}
              </span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </li>
          ))}
        </ol>
        <div className="admissions-after">
          <h3>What happens after applying?</h3>
          <p className="preserve-lines">
            {content?.afterApplying ||
              'The current application and review process has not been confirmed for this website. Ask the college how applications are acknowledged, reviewed and followed up. Sending an inquiry does not reserve a place.'}
          </p>
          <p className="preserve-lines">
            {content?.responseNote ||
              'Use your email address in the inquiry form so the college has a way to respond. A response time has not been published.'}
          </p>
        </div>
      </section>
      {content?.scholarshipNote && (
        <section className="shell scholarship-note" aria-labelledby="scholarship-title">
          <p className="eyebrow">Official guidance</p>
          <h2 id="scholarship-title">Scholarships &amp; support</h2>
          <p className="preserve-lines">{content.scholarshipNote}</p>
          <Link href={inquiry} className="text-link">
            Ask about the published guidance
          </Link>
        </section>
      )}
      <section className="shell section admissions-two-column" aria-labelledby="care-title">
        <div>
          <ShieldCheck size={28} strokeWidth={1.2} aria-hidden />
          <p className="eyebrow">Care at every step</p>
          <h2 id="care-title">
            Your questions.
            <br />
            Your information.
          </h2>
          <p>
            Use the inquiry form to ask a question. Share only the details needed for the college to
            respond. You can ask for help using the website or an accessible way to discuss
            admission.
          </p>
          <p className="preserve-lines">
            {content?.guardianNote ||
              'If a parent or guardian is helping, ask the college which consent is needed before sharing anyone else’s personal information.'}
          </p>
          <Link href="/contact?category=admissions#consent" className="text-link">
            Read the inquiry consent notice <ArrowUpRight size={17} aria-hidden />
          </Link>
        </div>
        <div id="admissions-faq">
          <h2>Good questions to ask.</h2>
          <Accordion
            className="faq-stack"
            items={[
              ...(content?.faqs ?? []).map((faq, index) => ({
                id: `admissions-faq-${index}`,
                title: faq.question,
                content: <p className="preserve-lines">{faq.answer}</p>,
              })),
              {
                id: 'admissions-faq-online-apply',
                title: 'Can I apply online now?',
                content: (
                  <>
                    <p>
                      Check application availability before preparing an online application. Online
                      intake requires an open approved program and the college’s approved
                      application and consent policy.
                    </p>
                    <Link href={apply}>Check application availability</Link>
                  </>
                ),
              },
              {
                id: 'admissions-faq-follow-up',
                title: 'How do I follow up on an application?',
                content: (
                  <>
                    <p>
                      Use your application reference and application email to follow up. A one-time
                      email code is required before a private status can be shown.
                    </p>
                    <Link href="/admissions/track">Application follow-up</Link>
                  </>
                ),
              },
              {
                id: 'admissions-faq-help',
                title: 'Can I get help with the website or my questions?',
                content: (
                  <>
                    <p>
                      Yes. Send a question through the contact form and describe the help you need.
                      Avoid including identity documents or private academic records.
                    </p>
                    <Link href={inquiry}>Ask for help</Link>
                  </>
                ),
              },
            ]}
          />
        </div>
      </section>
      {media.promotion && (
        <section className="shell section source-promotion" aria-labelledby="scott-promotion-title">
          <div>
            <p className="eyebrow">Your next chapter</p>
            <h2 id="scott-promotion-title">
              Be Scottian.
              <br />
              Be smarter.
            </h2>
            <p>Explore the programs and speak with the college about your next step.</p>
            <Link className="text-link" href="/academics">
              Explore programs <ArrowUpRight size={17} aria-hidden />
            </Link>
          </div>
          <figure>
            <ImageWrapper
              {...media.promotion}
              alt="Scott-branded promotional artwork featuring a student reading among books"
            />
            <figcaption>Be Scottian. Be smarter.</figcaption>
          </figure>
        </section>
      )}
      <section className="admissions-closing">
        <div className="shell">
          <div>
            <p className="eyebrow">Begin with a conversation</p>
            <h2>
              Bring your questions.
              <br />
              We’ll start there.
            </h2>
          </div>
          <div className="admissions-closing-actions">
            <Button asChild>
              <Link href={inquiry}>
                Ask a Question <ArrowUpRight size={18} aria-hidden />
              </Link>
            </Button>
            <p className="admissions-faq-footer-callout">
              <span>Have questions about admissions?</span>{' '}
              <Link href="/faq?category=admissions" className="text-link">
                View Admission FAQs <ArrowRight size={16} aria-hidden />
              </Link>
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
