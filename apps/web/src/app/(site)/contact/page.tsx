import Link from 'next/link';
import { ArrowUpRight, Phone, Mail, MapPin, Clock, MessageSquare } from 'lucide-react';
import { InquiryForm } from '@/components/sections/inquiry-form';
import { Accordion } from '@/components/ui/accordion';
import { pageMetadata } from '@/lib/seo';
import { Breadcrumbs } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { getPublicShell } from '@/repositories/public-site';
import { getApprovedProgram } from '@/repositories/programs';
import { env } from '@/lib/env';
export const metadata = pageMetadata(
  'Contact Scott',
  'Ask about programs, admissions or a campus visit. Find confirmed contact details and send an inquiry.',
  '/contact',
);
export default async function Contact({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams,
    { contact, unavailable } = await getPublicShell();
  const program =
    typeof query.program === 'string' ? await getApprovedProgram(query.program) : null;
  const category = program
    ? 'admissions'
    : query.category === 'admissions'
      ? 'admissions'
      : query.category === 'programs'
        ? 'programs'
        : query.category === 'visit'
          ? 'visit'
          : 'general';
  const localDelivery = ['localhost', '127.0.0.1', '::1'].includes(env().SMTP_HOST);
  const directions = contact?.coordinates
    ? `https://www.google.com/maps/dir/?api=1&destination=${contact.coordinates.latitude},${contact.coordinates.longitude}`
    : contact?.address
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`The Scott Science College, ${contact.address}`)}`
      : null;
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'ContactPage',
    name: 'Contact Scott',
    url: new URL('/contact', env().APP_URL).href,
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
      <section className="contact-hero">
        <div className="shell">
          <Breadcrumbs items={[{ label: 'Contact' }]} />
          <p className="eyebrow">A conversation starts here</p>
          <div className="page-hero-split">
            <h1>
              Let’s talk
              <br />
              about your next step.
            </h1>
            <p>Have a question about Scott? Tell us what you would like to know.</p>
          </div>
        </div>
      </section>
      <div className="shell contact-layout">
        <aside className="contact-info" aria-label="Contact details">
          <p className="eyebrow">Get in touch</p>
          <h2>
            Find your way
            <br />
            to Scott.
          </h2>
          {contact && (contact.phone || contact.email || contact.address) ? (
            <dl className="contact-channels">
              {contact.phone && (
                <div>
                  <dt>
                    <Phone size={18} aria-hidden />
                    Call the college
                  </dt>
                  <dd>
                    <a href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`}>{contact.phone}</a>
                  </dd>
                </div>
              )}
              {contact.email && (
                <div>
                  <dt>
                    <Mail size={18} aria-hidden />
                    Email the college
                  </dt>
                  <dd>
                    <a href={`mailto:${contact.email}`}>{contact.email}</a>
                  </dd>
                </div>
              )}
              {contact.address && (
                <div>
                  <dt>
                    <MapPin size={18} aria-hidden />
                    Campus address
                  </dt>
                  <dd>{contact.address}</dd>
                </div>
              )}
              {contact.officeHours.length > 0 && (
                <div>
                  <dt>
                    <Clock size={18} aria-hidden />
                    Office hours
                  </dt>
                  <dd>
                    {contact.officeHours.map((v) => (
                      <span key={v.label}>
                        {v.label}: {v.hours}
                        <br />
                      </span>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="contact-pending">
              {unavailable
                ? 'Contact details are temporarily unavailable. You can retry this page.'
                : 'Phone, email and campus directions are being confirmed. Use the inquiry form to leave your question.'}
            </p>
          )}
          <div className="visit-card location-preview">
            <iframe
              className="campus-map"
              title="The Scott Science College on Google Maps"
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3060.941521149646!2d74.4049835!3d32.029995799999995!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x39192d4e24710e1d%3A0x2e38e4858d5e18d9!2sThe%20Scott%20Science%20College!5e1!3m2!1sen!2s!4v1792249135301!5m2!1sen!2s"
              width="600"
              height="450"
              allowFullScreen
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
            />
            <MapPin size={36} strokeWidth={1} aria-hidden />
            <p className="eyebrow">Wahndo · Gujranwala</p>
            <h3>Plan your visit.</h3>
            <p>
              Explore the college location on Google Maps. Contact the college to arrange a suitable
              time for your visit.
            </p>
            {directions ? (
              <Button asChild variant="outline">
                <a href={directions} target="_blank" rel="noopener noreferrer">
                  {contact?.coordinates ? 'Get directions' : 'Search address in Maps'}{' '}
                  <ArrowUpRight size={17} aria-hidden />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </Button>
            ) : (
              <Button asChild variant="outline">
                <Link href="/contact?category=visit#inquiry">Ask about a visit</Link>
              </Button>
            )}
            <small>Map provided by Google Maps.</small>
          </div>
          <Link href="/report-a-problem" className="text-link">
            Report a website problem <ArrowUpRight size={17} aria-hidden />
          </Link>
        </aside>
        <section id="inquiry" className="contact-form-panel" aria-labelledby="inquiry-title">
          <MessageSquare size={30} strokeWidth={1} aria-hidden />
          <h2 id="inquiry-title">Send a message.</h2>
          <p>
            Choose a topic and share your question. Keep the reference shown after your inquiry is
            saved.
          </p>
          {localDelivery && (
            <p className="local-delivery-note">
              Local preview: this form saves locally and captures emails in Mailpit. It does not
              reach the college inbox.
            </p>
          )}
          <InquiryForm
            key={`${category}-${program?.slug ?? ''}-${query.subject === 'confidential-contact-request'}`}
            initialCategory={category}
            initialSubject={
              program
                ? `Admissions inquiry: ${program.title}`.slice(0, 160)
                : query.subject === 'confidential-contact-request'
                  ? 'Confidential contact request'
                  : ''
            }
            localDelivery={localDelivery}
          />
        </section>
      </div>
      <section className="shell contact-help section" aria-labelledby="contact-help-title">
        <div>
          <p className="eyebrow">A little guidance</p>
          <h2 id="contact-help-title">Before you write.</h2>
          <p>Find the right route for your question.</p>
        </div>
        <div className="faq-stack">
          <Accordion
            className="faq-stack"
            items={[
              {
                title: 'How do I ask about a program?',
                content: (
                  <p>
                    Explore the <Link href="/academics">Academics page</Link>, then use “Ask About
                    Admission” to include the published program title in your inquiry.
                  </p>
                ),
              },
              {
                title: 'What happens after I send a message?',
                content: (
                  <p>
                    Your inquiry is saved with a reference. Keep that reference for follow-up. A
                    receipt is sent to your email, or queued if email delivery is temporarily
                    unavailable.
                  </p>
                ),
              },
              {
                title: 'Where do I report a website issue?',
                content: (
                  <p>
                    Use <Link href="/report-a-problem">Report a Problem</Link> for a broken link,
                    accessibility issue or content correction.
                  </p>
                ),
              },
            ]}
          />
        </div>
      </section>
    </>
  );
}
