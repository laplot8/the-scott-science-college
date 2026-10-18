import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { InquiryForm } from '@/components/sections/inquiry-form';
import { SupportForm } from '@/components/sections/support-form';
import { JobApplicationForm } from '@/components/sections/job-application-form';
import { LoginForm } from '@/components/sections/login-form';
import { Button } from '@/components/ui/button';
import { vi } from 'vitest';
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
it.each([
  ['inquiry', <InquiryForm key="inquiry" />],
  ['support', <SupportForm key="support" local />],
  ['recruitment', <JobApplicationForm key="recruitment" slug="synthetic" local />],
  ['sign-in', <LoginForm key="sign-in" />],
])(
  'keeps %s transactional controls inert before hydration and prevents GET fallback',
  (_name, form) => {
    const html = renderToStaticMarkup(form);
    expect(html).toContain('method="post"');
    expect(html).toContain('disabled=""');
    expect(html).toContain('Enable JavaScript');
  },
);
it('keeps native buttons inert before handlers while retaining ordinary no-JS links', () => {
  expect(renderToStaticMarkup(<Button>Save</Button>)).toContain('disabled=""');
  const anchor = renderToStaticMarkup(
    <Button asChild>
      <a href="#about">About</a>
    </Button>,
  );
  expect(anchor).not.toContain('aria-disabled');
  expect(anchor).toContain('href="#about"');
  expect(
    renderToStaticMarkup(
      <Button type="submit" nativeSubmit>
        Search
      </Button>,
    ),
  ).not.toContain('disabled');
});
