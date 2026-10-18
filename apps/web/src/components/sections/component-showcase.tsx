'use client';
import { Button } from '@/components/ui/button';
import {
  TextField,
  Textarea,
  Select,
  FileUpload,
  Checkbox,
  FormField,
  Badge,
  Skeleton,
  EmptyState,
  Pagination,
} from '@/components/ui/primitives';
import { Accordion } from '@/components/ui/accordion';
import {
  Tabs,
  Dialog,
  AlertDialog,
  Tooltip,
  AccessibleLightbox,
} from '@/components/ui/interactive';
import { useToast } from '@/components/ui/toast-provider';
import { NoticeBanner, RetryPanel } from '@/components/ui/site-feedback';
import { ImageWrapper } from '@/components/ui/image-wrapper';
import { useTransition } from 'react';
import { CardMedia } from '@/components/ui/card-media';
export function ComponentShowcase({ page = 1 }: { page?: number }) {
  const toast = useToast();
  const [, startTransition] = useTransition();
  const graphic = {
    src: '/opengraph-image',
    alt: 'Scott typographic preview — not a campus photograph',
    width: 1200,
    height: 630,
  };
  return (
    <>
      <p className="notice">
        Local component review. Examples below demonstrate website states and are not college
        announcements or factual claims.
      </p>
      <div className="component-grid">
        <section className="component-demo">
          <h2>Buttons & notifications</h2>
          <div className="button-row">
            {(['primary', 'secondary', 'outline', 'text'] as const).map((variant) => (
              <Button
                key={variant}
                variant={variant}
                onClick={() => toast(`${variant} action completed.`)}
              >
                {variant}
              </Button>
            ))}
          </div>
          <div className="button-row">
            <Button disabled>Disabled</Button>
            <Button loading>Saving…</Button>
            <Button size="sm" onClick={() => toast('Small action completed.', 'success')}>
              Small
            </Button>
            <Button size="lg" onClick={() => toast('Large action completed.')}>
              Large
            </Button>
          </div>
          <Button onClick={() => toast('Example recoverable failure.', 'error')} variant="text">
            Show error notification
          </Button>
        </section>
        <section className="component-demo">
          <h2>Form controls</h2>
          <FormField id="sample-name" label="Example name" hint="An example hint.">
            <TextField id="sample-name" aria-describedby="sample-name-hint" />
          </FormField>
          <FormField id="sample-error" label="Example invalid field" error="Enter a valid value.">
            <TextField id="sample-error" aria-invalid aria-describedby="sample-error-error" />
          </FormField>
          <FormField id="sample-select" label="Example choice">
            <Select id="sample-select">
              <option>One</option>
              <option>Two</option>
            </Select>
          </FormField>
          <FormField id="sample-note" label="Example note">
            <Textarea id="sample-note" />
          </FormField>
          <FormField
            id="sample-file"
            label="Local file selection"
            hint="Selection only. Uploads remain unavailable."
          >
            <FileUpload id="sample-file" aria-describedby="sample-file-hint" />
          </FormField>
          <label>
            <Checkbox />
            Example consent
          </label>
        </section>
        <section className="component-demo">
          <h2>Disclosure & tabs</h2>
          <Accordion items={[{ title: 'Example question', content: <p>Example answer.</p> }]} />
          <Tabs
            items={[
              { label: 'Overview', content: <p>Overview panel.</p> },
              { label: 'Details', content: <p>Details panel.</p> },
            ]}
          />
          <Tooltip label="Additional context">Focus or hover for context</Tooltip>
        </section>
        <section className="component-demo">
          <h2>Dialogs</h2>
          <div className="button-row">
            <Dialog label="Example dialog" trigger="Open dialog">
              <p>Escape closes this modal and returns focus to its trigger.</p>
            </Dialog>
            <AlertDialog label="Example confirmation" trigger="Open confirmation">
              <p>A confirmation pattern. No data is changed by this example.</p>
            </AlertDialog>
          </div>
        </section>
        <section className="component-demo">
          <h2>Content states</h2>
          <Badge>Neutral</Badge> <Badge tone="blue">Information</Badge>{' '}
          <Badge tone="success">Success</Badge> <Badge tone="error">Error</Badge>
          <EmptyState title="Example empty collection">No items are available.</EmptyState>
          <Skeleton label="Example loading state" />
          <Pagination page={page} pages={2} href={(p) => `/design-system?page=${p}`} />
        </section>
        <section className="component-demo">
          <h2>Image & lightbox</h2>
          <ImageWrapper {...graphic} />
          <AccessibleLightbox image={graphic} />
          <ImageWrapper
            src="/missing-demo-image.png"
            alt="Example unavailable image"
            width={1200}
            height={630}
          />
        </section>
        <section className="component-demo">
          <h2>Recovery & announcement</h2>
          <RetryPanel title="Example service interruption" />
          <NoticeBanner
            id="component-example"
            title="Component example"
            body="This is a dismissal demonstration, not a college announcement."
          />
        </section>
        <section className="component-demo">
          <h2>Error boundary</h2>
          <p>
            This local-only action raises an example rendering error to review the real Next.js
            error view.
          </p>
          <Button
            variant="outline"
            onClick={() =>
              startTransition(() => {
                throw new Error('DESIGN_SYSTEM_TEST_ERROR');
              })
            }
          >
            Test error view
          </Button>
        </section>
      </div>
      <section className="section" aria-label="Card image states">
        <h2>Card images & placeholders</h2>
        <p>
          Local component examples: missing media stays visibly distinct from an approved
          photograph.
        </p>
        <div className="grid-3">
          {(['person', 'program', 'news', 'gallery'] as const).map((kind) => (
            <article className="editorial-card" key={kind}>
              <CardMedia kind={kind} title={`Example ${kind}`} />
              <div className="card-content">
                <h3>Example {kind}</h3>
                <p>Default media state.</p>
              </div>
            </article>
          ))}
          <article className="editorial-card">
            <CardMedia kind="gallery" title="Example approved image" image={graphic} />
            <div className="card-content">
              <h3>Example image frame</h3>
              <p>Fixed thumbnail crop; original proportions remain undistorted.</p>
            </div>
          </article>
        </div>
      </section>
    </>
  );
}
