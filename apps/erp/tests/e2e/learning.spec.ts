import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { signInDemo, openWorkspacePage, csrfFor, type DemoLogin } from './helpers';
type F = {
  attendance: {
    attendanceTeacher: DemoLogin;
    studentLogin: DemoLogin;
    otherStudentLogin: DemoLogin;
    lessonId: string;
    prefix: string;
  };
  scheduling: { teacherLogin: DemoLogin };
  learning: { outsider: DemoLogin; lessonId: string; day: string; publish: string; due: string };
};
const fixture = () => JSON.parse(readFileSync('../../.local/erp/e2e-fixtures.json', 'utf8')) as F;
const require = createRequire(import.meta.url);
test('Teacher publishes quarantined homework; enrolled Student submits and receives assigned feedback', async ({
  page,
}) => {
  const f = fixture(),
    title = `Synthetic browser homework ${f.attendance.prefix}`;
  await signInDemo(page, f.attendance.attendanceTeacher);
  await openWorkspacePage(page, '/learning');
  await page.getByText('Create diary, homework or material', { exact: true }).click();
  await page.getByLabel('Learning lesson', { exact: true }).selectOption(f.learning.lessonId);
  await page.getByLabel('Learning type', { exact: true }).selectOption('Assignment');
  await page.getByLabel('Learning title', { exact: true }).fill(title);
  await page
    .getByLabel('Learning content', { exact: true })
    .fill('Synthetic complete local browser homework content');
  await page.getByText('Schedule visibility', { exact: true }).click();
  await page.getByLabel('Publish time (Pakistan)', { exact: true }).fill(f.learning.publish);
  await page.getByLabel('Assignment deadline (Pakistan)', { exact: true }).fill(f.learning.due);
  await page
    .getByLabel('Creation reason', { exact: true })
    .fill('Synthetic browser homework creation');
  const [created] = await Promise.all([
    page.waitForResponse(
      (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/learning/items',
    ),
    page.getByRole('button', { name: 'Save learning draft', exact: true }).click(),
  ]);
  expect(created.status()).toBe(200);
  const article = page.getByRole('article', { name: title, exact: true });
  await expect(article).toBeVisible();
  await article.getByLabel('Synthetic private text file', { exact: true }).setInputFiles({
    name: 'lesson.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Synthetic browser private lesson notes'),
  });
  await article.getByRole('button', { name: 'Upload into quarantine', exact: true }).click();
  await expect(
    article.getByText('lesson.txt · 38 bytes · Quarantined / Pending', { exact: false }),
  ).toBeVisible();
  await expect(article.getByRole('link', { name: 'Download lesson.txt', exact: true })).toHaveCount(
    0,
  );
  await article.getByRole('button', { name: 'Scan synthetic text', exact: true }).click();
  await expect(
    article.getByRole('link', { name: 'Download lesson.txt', exact: true }),
  ).toBeVisible();
  const downloadHref = await article
    .getByRole('link', { name: 'Download lesson.txt', exact: true })
    .getAttribute('href');
  await article
    .getByLabel(`Transition reason ${title}`, { exact: true })
    .fill('Synthetic publication after private scan');
  await article.getByRole('button', { name: 'Apply publication transition', exact: true }).click();
  await expect(
    article.getByText(new RegExp(`Assignment · ${f.learning.day} · Published`)),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.attendance.studentLogin);
  await page.goto('/learning');
  await page.getByText('Filter and search learning', { exact: true }).click();
  await page.getByLabel('Academic date', { exact: true }).fill(f.learning.day);
  await page.getByRole('button', { name: 'Apply learning filters', exact: true }).click();
  await expect(
    page.getByRole('complementary', { name: 'Diary grouped by subject', exact: true }),
  ).toContainText(title);
  await expect(article).toBeVisible();
  expect((await page.request.get(downloadHref!)).status()).toBe(200);
  await article
    .getByLabel('Your submission text', { exact: true })
    .fill('Synthetic student browser answer with explicit attempt');
  await article.getByRole('button', { name: 'Create own submission draft', exact: true }).click();
  await expect(
    article.getByRole('heading', { name: 'My submission · Draft', exact: true }),
  ).toBeVisible();
  const submission = article.locator('.submission');
  await submission.getByLabel('Synthetic private text file', { exact: true }).setInputFiles({
    name: 'answer.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Synthetic browser student attachment'),
  });
  await submission.getByRole('button', { name: 'Upload into quarantine', exact: true }).click();
  await expect(submission.getByText(/answer.txt.*Quarantined \/ Pending/)).toBeVisible();
  await submission.getByRole('button', { name: 'Scan synthetic text', exact: true }).click();
  await expect(
    submission.getByRole('link', { name: 'Download answer.txt', exact: true }),
  ).toBeVisible();
  await submission.getByLabel('I confirm this submission attempt', { exact: true }).check();
  await submission.getByRole('button', { name: 'Submit own work', exact: true }).click();
  await expect(submission.getByRole('heading', { name: / · Submitted/ })).toBeVisible();
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `../../docs/evidence/erp/phase06/student-${width}.png`,
      fullPage: true,
    });
  }
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const violations = await page.evaluate(async () => {
    const axe = (
      window as unknown as {
        axe: { run: () => Promise<{ violations: { id: string; impact: string }[] }> };
      }
    ).axe;
    return (await axe.run()).violations.filter((v) => ['serious', 'critical'].includes(v.impact));
  });
  expect(violations).toEqual([]);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.scheduling.teacherLogin);
  await page.goto('/learning');
  const v = (await (await page.request.get('/api/learning/view')).json()).data;
  expect(v.items.some((i: { title: string }) => i.title === title)).toBe(false);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.attendance.attendanceTeacher);
  await page.goto('/learning');
  await article
    .getByLabel('Teacher feedback', { exact: true })
    .fill('Synthetic reviewed explanation; continue with the next exercise');
  await article.getByRole('button', { name: 'Record qualitative feedback', exact: true }).click();
  await expect(article.getByRole('heading', { name: / · Reviewed/ })).toBeVisible();
  await article.getByRole('button', { name: 'View edit history', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Retained edit history', exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: '../../docs/evidence/erp/phase06/teacher-feedback.png',
    fullPage: true,
  });
});
test('unsaved edit guard, no-results date filters and rejected private bytes have working outcomes', async ({
  page,
}) => {
  const f = fixture();
  await signInDemo(page, f.attendance.attendanceTeacher);
  await page.goto('/learning');
  await page.getByText('Create diary, homework or material', { exact: true }).click();
  await page.getByLabel('Learning title', { exact: true }).fill('Synthetic unsaved learning');
  page.once('dialog', (d) => d.dismiss());
  await page.getByRole('button', { name: 'Next-day diary', exact: true }).click();
  await expect(page.getByLabel('Learning title', { exact: true })).toHaveValue(
    'Synthetic unsaved learning',
  );
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Next-day diary', exact: true }).click();
  await expect(
    page.getByText('No learning records match these filters.', { exact: true }),
  ).toBeVisible();
  const csrf = await csrfFor(page),
    headers = {
      origin: 'https://127.0.0.2:3444',
      'x-csrf-token': csrf,
      'idempotency-key': randomUUID(),
    };
  const item = (
    await (
      await page.request.post('/api/learning/items', {
        headers,
        data: {
          occurrenceId: f.learning.lessonId,
          kind: 'Material',
          title: `Synthetic rejected browser ${f.attendance.prefix}`,
          body: 'Synthetic blocked upload exercise',
          publishAt: `${f.learning.publish}:00+05:00`,
          reason: 'Synthetic rejected attachment test',
        },
      })
    ).json()
  ).data;
  const upload = (
    await (
      await page.request.post(`/api/learning/uploads/Item/${item.id}`, {
        headers: {
          ...headers,
          'idempotency-key': randomUUID(),
          'content-type': 'text/plain',
          'x-file-name': 'rejected.txt',
        },
        data: Buffer.from('Synthetic MALWARE-TEST content'),
      })
    ).json()
  ).data;
  const scan = await page.request.post(`/api/learning/files/${upload.id}/scan`, {
    headers: { ...headers, 'idempotency-key': randomUUID() },
    data: { version: 1 },
  });
  expect((await scan.json()).data.state).toBe('Rejected');
  expect((await page.request.get(`/api/learning/files/${upload.id}`)).status()).toBe(404);
  await page.getByRole('button', { name: 'All authorized work', exact: true }).click();
  const article = page.getByRole('article', {
    name: `Synthetic rejected browser ${f.attendance.prefix}`,
    exact: true,
  });
  await expect(article.getByText(/rejected.txt.*Rejected \/ Rejected/)).toBeVisible();
  await article.getByRole('button', { name: 'Unlink attachment', exact: true }).click();
  await expect(article.getByText('No attached files.', { exact: true })).toBeVisible();
});
test('other Student direct download and teacher review APIs stay denied', async ({ page }) => {
  const f = fixture();
  await signInDemo(page, f.attendance.attendanceTeacher);
  const teacherView = (await (await page.request.get('/api/learning/view')).json()).data as {
    files: { _id: string }[];
    submissions: { _id: string; version: number }[];
  };
  expect(teacherView.files.length).toBeGreaterThan(0);
  expect(teacherView.submissions.length).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.learning.outsider);
  await page.goto('/learning');
  await expect(
    page.getByText('No learning records match these filters.', { exact: true }),
  ).toBeVisible();
  expect((await page.request.get(`/api/learning/files/${teacherView.files[0]._id}`)).status()).toBe(
    403,
  );
  expect(
    (
      await page.request.post(
        `/api/learning/submissions/${teacherView.submissions[0]._id}/review`,
        {
          headers: {
            origin: 'https://127.0.0.2:3444',
            'x-csrf-token': await csrfFor(page),
            'idempotency-key': randomUUID(),
          },
          data: {
            version: teacherView.submissions[0].version,
            feedback: 'Synthetic forbidden feedback',
          },
        },
      )
    ).status(),
  ).toBe(403);
  const r = await page.request.post('/api/learning/items', {
    headers: {
      origin: 'https://127.0.0.2:3444',
      'x-csrf-token': await csrfFor(page),
      'idempotency-key': randomUUID(),
    },
    data: {
      occurrenceId: f.learning.lessonId,
      kind: 'Diary',
      title: 'Synthetic unauthorized author',
      body: 'Synthetic denied body',
      publishAt: '2026-10-19T08:00:00Z',
      reason: 'Synthetic unauthorized API',
    },
  });
  expect(r.status()).toBe(403);
});
