import {
  test,
  expect,
  type Page,
  type APIRequestContext,
  type APIResponse,
} from '@playwright/test';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { hashPassword } from '../../src/lib/auth/crypto';
import { programDraftSchema } from '../../src/lib/content/programs';
import { admissionsContentSchema } from '../../src/lib/content/admissions';
import { karachiInput } from '../../src/lib/content/news';
import { localImageFixture } from '../fixtures/media';
import type { EditorProgram } from '../../src/services/program-editor';
import type { EditorAdmissions } from '../../src/services/admissions-editor';
const require = createRequire(import.meta.url),
  output = resolve(process.env.SCOTT_ADMISSIONS_EVIDENCE_DIR ?? '../../docs/evidence/phase-11-12'),
  origin = { Origin: 'http://localhost:3500' },
  email = 'admissions-admin@example.test',
  password = 'Synthetic-phase12-browser-password-only',
  past = new Date(Date.now() - 60000).toISOString(),
  future = new Date(Date.now() + 86400000).toISOString();
let db: mongoose.Connection,
  adminId: mongoose.Types.ObjectId,
  editorId: mongoose.Types.ObjectId,
  assetId: string,
  program: EditorProgram;
async function json<T>(response: APIResponse, status = 200): Promise<T> {
  const body = await response.json();
  expect(response.status(), JSON.stringify(body)).toBe(status);
  return body.data as T;
}
function fields(record: EditorProgram) {
  const { id, state, ...data } = record;
  void id;
  void state;
  return data;
}
async function login(request: APIRequestContext, editor = false) {
  await json(
    await request.post('/api/auth/login', {
      headers: origin,
      data: { email: editor ? 'admissions-editor@example.test' : email, password },
    }),
  );
}
async function create(request: APIRequestContext, slug: string, title: string) {
  return json<EditorProgram>(
    await request.post('/api/editor/programs', {
      headers: origin,
      data: programDraftSchema.parse({
        title,
        slug,
        category: 'intermediate',
        summary: 'Synthetic test program. This is not a confirmed college offering.',
        sourceReference: 'Private synthetic program approval',
        publishedAt: past,
        developmentOnly: false,
      }),
    }),
    201,
  );
}
async function publish(
  request: APIRequestContext,
  item: EditorProgram,
  patch: Record<string, unknown> = {},
) {
  return json<EditorProgram>(
    await request.patch(`/api/editor/programs/${item.id}`, {
      headers: origin,
      data: { ...fields(item), ...patch, action: 'publish', confirmAccuracy: true },
    }),
  );
}
async function shot(page: Page, name: string) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await page.screenshot({ path: `${output}/${name}.png`, fullPage: true });
}
async function axe(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => {
    document.getAnimations?.().forEach((a) => {
      try {
        a.finish();
      } catch {
        // Infinite animations cannot be finished.
      }
    });
  });
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const violations = await page.evaluate(
    async () =>
      (
        await window.axe.run(document.querySelector('main')!, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
        })
      ).violations,
  );
  expect(violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual([]);
}
test.describe.serial('Individual programs and admissions overview', () => {
  test.beforeAll(async () => {
    await mkdir(output, { recursive: true });
    expect(process.env.SCOTT_ADMISSIONS_TEST_URI).toMatch(/\/scott_admissions_e2e_/);
    db = await mongoose.createConnection(process.env.SCOTT_ADMISSIONS_TEST_URI!).asPromise();
    adminId = new mongoose.Types.ObjectId();
    editorId = new mongoose.Types.ObjectId();
    const passwordHash = await hashPassword(password);
    await db.collection('editorialusers').insertMany([
      {
        _id: adminId,
        email,
        displayName: 'Synthetic admissions admin',
        role: 'Admin',
        passwordHash,
        enabled: true,
      },
      {
        _id: editorId,
        email: 'admissions-editor@example.test',
        displayName: 'Synthetic admissions editor',
        role: 'Editor',
        passwordHash,
        enabled: true,
      },
    ]);
    const image = await localImageFixture(31, 960, 600);
    assetId = String(
      (
        await db.collection('assetrecords').insertOne({
          ...image,
          rightsStatus: 'approved',
          consentRequired: false,
          consentApproved: true,
          approvedBy: adminId,
        })
      ).insertedId,
    );
    await writeFile(
      `${output}/fixture-context.json`,
      JSON.stringify(
        {
          uri: process.env.SCOTT_ADMISSIONS_TEST_URI,
          note: 'Isolated synthetic acceptance database only; no college facts/photos approved.',
          capturedAt: new Date().toISOString(),
        },
        null,
        2,
      ),
    );
  });
  test.afterAll(async () => {
    if (db) {
      await db
        .collection('editorialusers')
        .updateMany({ _id: { $in: [adminId, editorId] } }, { $set: { enabled: false } });
      await db.close();
    }
  });
  test('unconfirmed intake and all three main actions work without exposing a partial application', async ({
    page,
    request,
  }) => {
    expect((await request.get('/api/editor/admissions')).status()).toBe(401);
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/admissions');
      await expect(page.locator('#intake-title')).toHaveText(
        'Contact admissions to confirm current intake',
      );
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await shot(page, `admissions-unconfirmed-${width}`);
    }
    await axe(page);
    await expect(
      page.getByRole('heading', { name: 'Program details are being confirmed' }),
    ).toBeVisible();
    await expect(page.getByText('Scholarships & support', { exact: true })).toHaveCount(0);
    const actions = page.getByRole('group', { name: 'Admissions actions' });
    await expect(actions.getByRole('link', { name: 'Apply Online', exact: true })).toHaveCount(0);
    await expect(
      actions.getByRole('link', { name: 'Get admissions guidance', exact: true }),
    ).toHaveAttribute('href', '/contact?category=admissions#inquiry');
    await actions
      .getByRole('link', { name: 'Check application availability', exact: true })
      .click();
    await expect(page).toHaveURL(/\/admissions\/apply$/);
    await expect(
      page.getByText('Online applications are not available on this website.', { exact: true }),
    ).toBeVisible();
    await expect(page.locator('form')).toHaveCount(0);
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
    await axe(page);
    await shot(page, 'apply-availability');
    await page.getByRole('link', { name: 'Contact admissions', exact: true }).click();
    await expect(page).toHaveURL(/contact\?category=admissions#inquiry$/);
    await expect(page.getByLabel('Inquiry category')).toHaveValue('admissions');
    await page.goto('/admissions');
    await page.getByRole('link', { name: 'Follow up on an application', exact: true }).click();
    await expect(page).toHaveURL(/\/admissions\/track$/);
    await expect(page.getByLabel('Application reference', { exact: true })).toBeEnabled();
    await expect(page.getByLabel('Application email', { exact: true })).toBeVisible();
    await expect(page.locator('.tracking-current')).toHaveCount(0);
    await axe(page);
    await shot(page, 'track-availability');
    await page.goto('/admissions');
    await page
      .locator('.admissions-main-actions')
      .getByRole('link', { name: 'Get admissions guidance', exact: true })
      .click();
    await expect(page.getByLabel('Inquiry category')).toHaveValue('admissions');
    await page.goto('/admissions');
    await page.getByRole('link', { name: 'Read the inquiry consent notice', exact: true }).click();
    await expect(page).toHaveURL(/contact\?category=admissions#consent$/);
    await expect(page.getByRole('checkbox')).toBeVisible();
    await expect(
      page.getByText(
        'I agree that my inquiry and contact details may be stored and used to respond.',
      ),
    ).toBeVisible();
  });
  test('program links lead to the concise listing while private offers retain actual 404s', async ({
    page,
    request,
  }) => {
    await login(request);
    const privateProgram = await create(request, 'synthetic-private', 'Synthetic private program');
    program = await publish(
      request,
      await create(request, 'synthetic-science', 'Synthetic science pathway'),
      {
        description:
          'Synthetic program overview for acceptance testing only.\n\nNo real college offering is claimed.',
        duration: 'Synthetic duration',
        structure: 'Synthetic approved program structure.',
        subjects: ['Synthetic subject A', 'Synthetic subject B'],
        combinations: ['Synthetic combination A + B'],
        studyGoals: ['Explore a synthetic study goal'],
        facilities: ['Synthetic teaching facility'],
        pathways: ['Explore further study subject to independent entry requirements.'],
        eligibility: 'Synthetic eligibility for testing only.',
        affiliation: 'Synthetic affiliation, not an actual college claim.',
        accreditation: 'Synthetic accreditation for tests only.',
        intakeStatus: 'open',
        assetId,
        imageCaption: 'Synthetic geometry illustration; not a college photograph.',
        faqs: [
          {
            question: 'What does this synthetic fixture demonstrate?',
            answer: 'Approved program details and safe publication behavior.',
          },
        ],
      },
    );
    await publish(request, await create(request, 'synthetic-related', 'Synthetic related pathway'));
    await publish(request, await create(request, 'synthetic-future', 'Synthetic future program'), {
      publishedAt: future,
    });
    const archived = await publish(
      request,
      await create(request, 'synthetic-archived', 'Synthetic archived program'),
    );
    await json(
      await request.delete(`/api/editor/programs/${archived.id}`, {
        headers: origin,
        data: { version: archived.version },
      }),
    );
    for (const slug of [
      privateProgram.slug,
      'synthetic-future',
      'synthetic-archived',
      'not-a-program',
      'INVALID',
    ]) {
      const response = await request.get(`/academics/${slug}`);
      expect(response.status()).toBe(404);
      expect((await request.get(`/api/programs/${slug}/social-image`)).status()).toBe(404);
      expect(await response.text()).not.toContain('Private synthetic program approval');
    }
    await page.goto('/academics/synthetic-science');
    await expect(page).toHaveURL(/\/academics\?q=/);
    await expect(page.locator('#synthetic-science h3')).toHaveText(program.title);
    await page.reload();
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
      'href',
      'http://localhost:3500/academics',
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      'http://localhost:3500/opengraph-image',
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /Academics/);
    const schema = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(schema.join()).not.toContain('"@type":"Course"');
    expect(schema.join()).not.toContain('AggregateRating');
    expect(await page.locator('body').innerText()).not.toContain(
      'Private synthetic program approval',
    );
    await expect(
      page.locator('.academic-card img, .academic-card details, .academic-card dl'),
    ).toHaveCount(0);
    const image = await request.get('/api/programs/synthetic-science/social-image');
    expect(image.status()).toBe(200);
    expect(image.headers()['content-type']).toContain('image/png');
    expect((await image.body()).subarray(0, 8)).toEqual(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    );
    await page
      .locator('#synthetic-science')
      .getByRole('link', { name: /Ask about this program/ })
      .click();
    await expect(page).toHaveURL(/contact\?program=synthetic-science#inquiry$/);
    await expect(page.getByLabel('Subject (optional)')).toHaveValue(
      'Admissions inquiry: Synthetic science pathway',
    );
    await page.context().addCookies((await request.storageState()).cookies);
    await page.goto(`/studio/programs/${program.id}`);
    await page
      .getByLabel('Confirmed program structure')
      .fill('Synthetic structure revised through the CMS.');
    await page.getByRole('button', { name: 'Save program draft', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Program draft saved');
    expect((await request.get('/academics/synthetic-science')).status()).toBe(404);
    await page.getByRole('checkbox', { name: /I have verified this program/ }).check();
    await page.getByRole('button', { name: 'Approve program publication', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Program publication approved');
    program = await json<EditorProgram>(await request.get(`/api/editor/programs/${program.id}`));
    expect(program.structure).toBe('Synthetic structure revised through the CMS.');
    await page.goto('/academics/synthetic-science');
    await expect(page.getByText('Synthetic structure revised through the CMS.')).toHaveCount(0);
    await axe(page);
  });
  test('the restricted admissions desk publishes open/closed states, rejects stale saves and expiry hides claims', async ({
    page,
    request,
  }) => {
    await login(request, true);
    const content = admissionsContentSchema.parse({
      status: 'open',
      verifiedUntil: future,
      sourceReferences: ['Private synthetic admissions approval'],
    });
    expect(
      (
        await request.patch('/api/editor/admissions', {
          headers: origin,
          data: { version: 0, action: 'publish', confirmAccuracy: true, content },
        })
      ).status(),
    ).toBe(403);
    await login(request);
    expect(
      (
        await request.patch('/api/editor/admissions', {
          headers: { Origin: 'https://evil.example.test' },
          data: { version: 0, action: 'save-draft', content },
        })
      ).status(),
    ).toBe(403);
    await page.context().addCookies((await request.storageState()).cookies);
    await page.goto('/studio/admissions');
    await page.getByLabel('Management-confirmed intake status').selectOption('open');
    await page
      .getByLabel('Verification expires (required for publication)')
      .fill(karachiInput(future));
    await page
      .getByLabel('Verified college introduction')
      .fill('Synthetic admissions introduction for local testing only.');
    await page.getByLabel('Verified general eligibility').fill('Synthetic general entry criteria.');
    await page
      .getByLabel('Confirmed process after applying')
      .fill('Synthetic acknowledgment and review process for tests only.');
    await page
      .getByLabel('Confirmed response channels / timing')
      .fill('Synthetic response policy for tests only.');
    await page
      .getByLabel('Confirmed document checklist', { exact: true })
      .fill('Synthetic document requirement');
    await page.getByLabel('Step 1 title', { exact: true }).fill('Synthetic first step');
    await page
      .getByLabel('Step 1 description', { exact: true })
      .fill('Synthetic confirmed process for the fixture.');
    await page.getByLabel('FAQ 1 question').fill('Synthetic admissions question?');
    await page.getByLabel('FAQ 1 answer').fill('Synthetic confirmed answer.');
    await page
      .getByLabel('Official scholarship information (optional)')
      .fill('Synthetic scholarship guidance. Not an actual college scholarship.');
    await page.getByLabel('Approved admissions photograph').selectOption(assetId);
    await page
      .getByLabel('Verified photograph caption')
      .fill('Synthetic geometry; not campus photography.');
    await page
      .getByLabel('Management approval / source references')
      .fill('Private synthetic admissions approval');
    await page.getByRole('button', { name: 'Save admissions draft', exact: true }).click();
    await expect(page.locator('.editor-workspace').first().getByRole('status')).toContainText(
      'content is private',
    );
    const draft = await json<EditorAdmissions>(await request.get('/api/editor/admissions'));
    await page.getByRole('checkbox', { name: /I have verified all admissions claims/ }).check();
    await page.getByRole('button', { name: 'Approve admissions publication', exact: true }).click();
    await expect(page.locator('.editor-workspace').first().getByRole('status')).toContainText(
      'publication approved',
    );
    expect(
      (
        await request.patch('/api/editor/admissions', {
          headers: origin,
          data: { version: draft.version, action: 'save-draft', content },
        })
      ).status(),
    ).toBe(409);
    await page.goto('/admissions?program=synthetic-science');
    await expect(page.locator('#intake-title')).toHaveText('Admissions open');
    await expect(page.getByRole('heading', { name: 'Your document checklist' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Scholarships & support' })).toBeVisible();
    const html = await (await request.get('/admissions')).text();
    expect(html).not.toContain('Private synthetic admissions approval');
    const options = await page.locator('#admissions-program option').allTextContents();
    expect(options.join()).not.toMatch(/private program|future program|archived program/);
    expect(options).toHaveLength(3);
    await shot(page, 'admissions-open-desktop');
    await axe(page);
    let setting = await json<EditorAdmissions>(await request.get('/api/editor/admissions'));
    setting = await json<EditorAdmissions>(
      await request.patch('/api/editor/admissions', {
        headers: origin,
        data: {
          ...setting,
          approved: undefined,
          action: 'publish',
          confirmAccuracy: true,
          content: { ...setting.content, status: 'closed' },
        },
      }),
    );
    await page.reload();
    await expect(page.locator('#intake-title')).toHaveText('Admissions closed');
    await shot(page, 'admissions-closed');
    await db
      .collection('sitesettings')
      .updateOne(
        { key: 'admissions' },
        { $set: { 'value.verifiedUntil': new Date(0).toISOString() } },
      );
    await page.reload();
    await expect(page.locator('#intake-title')).toHaveText(
      'Contact admissions to confirm current intake',
    );
    await expect(page.getByText('Synthetic document requirement')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Scholarships & support' })).toHaveCount(0);
    await shot(page, 'admissions-expired');
    expect(
      (
        await request.post('/api/admissions', {
          headers: { ...origin, 'Idempotency-Key': randomUUID() },
          data: {
            name: 'Synthetic blocked application',
            email: 'blocked12@example.test',
            consent: true,
            programId: program.id,
          },
        })
      ).status(),
    ).toBe(422);
    expect(await db.collection('admissionapplications').countDocuments()).toBe(0);
    await json(
      await request.patch('/api/editor/admissions', {
        headers: origin,
        data: {
          version: setting.version,
          action: 'publish',
          confirmAccuracy: true,
          content: { ...setting.content, status: 'open', verifiedUntil: future },
        },
      }),
    );
  });
  test('program chooser, mobile hierarchy, keyboard disclosures and a preselected real inquiry work', async ({
    page,
    request,
  }) => {
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const [path, name] of [
        ['/academics/synthetic-science', 'short-program-listing'],
        ['/admissions?program=synthetic-science', 'admissions-published'],
      ]) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        await shot(page, `${name}-${width}`);
      }
    }
    await axe(page);
    await page.getByLabel('Choose a program').selectOption('synthetic-related');
    await expect(page).toHaveURL(/\/admissions\?program=synthetic-related$/);
    await expect(page.locator('.admissions-selected h3')).toHaveText('Synthetic related pathway');
    await page.goto('/admissions?program=synthetic-private');
    await expect(
      page.getByText('That program is not currently available', { exact: false }),
    ).toBeVisible();
    await expect(page.locator('#admissions-program')).toHaveValue('');
    await page.goto('/admissions?program=synthetic-science');
    const summary = page.locator('#admissions-faq summary').first();
    await summary.press('Enter');
    await expect(page.locator('#admissions-faq details').first()).toHaveAttribute('open', '');
    await axe(page);
    await page.goto('/admissions');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('main')).toBeFocused();
    await page.goto('/admissions?program=synthetic-science');
    await page.getByRole('link', { name: 'Ask about this program', exact: true }).click();
    await expect(page.getByLabel('Subject (optional)')).toHaveValue(
      'Admissions inquiry: Synthetic science pathway',
    );
    await page.getByLabel('Name', { exact: true }).fill('Synthetic program applicant question');
    await page.getByLabel('Email address').fill(`phase12-${randomUUID()}@example.test`);
    await page
      .getByLabel('Message', { exact: true })
      .fill('Synthetic admission inquiry; no student information.');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Send inquiry', exact: true }).click();
    await expect(page.locator('.submission-receipt')).toContainText('SC-');
    const reference = (await page.locator('.submission-receipt').innerText()).match(
      /SC-[a-f0-9-]{36}/,
    )![0];
    expect(await db.collection('contactinquiries').countDocuments({ reference })).toBe(1);
    const messages = await (await request.get('http://127.0.0.1:8025/api/v1/messages')).json();
    expect(
      messages.messages.filter((m: { Subject: string }) => m.Subject.includes(reference)),
    ).toHaveLength(2);
    await shot(page, 'program-inquiry-receipt');
    for (const route of ['/admissions/apply?program=synthetic-science', '/admissions/track']) {
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto(route);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await axe(page);
    }
  });
});
