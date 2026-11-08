import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { signInDemo, csrfFor, type DemoLogin } from './helpers';
type F = {
  attendanceTeacher: DemoLogin;
  studentLogin: DemoLogin;
  otherStudentLogin: DemoLogin;
  outsider: DemoLogin;
  reviewer: DemoLogin;
  clerk: DemoLogin;
  admin: DemoLogin;
  assignmentB: string;
  prefix: string;
  studentA: string;
};
const fixture = () =>
  JSON.parse(readFileSync('../../.local/erp/e2e-fixtures.json', 'utf8')).communications as F;
async function post(page: import('@playwright/test').Page, path: string, data: unknown) {
  return page.request.post(`/api/communications/${path}`, {
    headers: {
      origin: 'https://127.0.0.2:3444',
      'x-csrf-token': await csrfFor(page),
      'idempotency-key': randomUUID(),
    },
    data,
  });
}
async function openSupport(page: import('@playwright/test').Page) {
  await page.goto('/communications?view=support');
  await expect(page.getByRole('heading', { name: 'Support tickets', exact: true })).toBeVisible();
}
test('private subject notice requires review, sends persisted in-app notification and keeps files out of other audiences', async ({
  page,
}) => {
  const f = fixture(),
    title = `Synthetic Browser Notice ${f.prefix}`;
  await signInDemo(page, f.attendanceTeacher);
  await page.goto('/communications');
  await page.getByRole('button', { name: 'New notice', exact: true }).click();
  await page.getByLabel('Notice title', { exact: true }).fill(title);
  await page
    .getByLabel('Notice message', { exact: true })
    .fill('Synthetic browser subject announcement for enrolled students');
  const today = await page.getByLabel('Notice start date', { exact: true }).inputValue(),
    end = new Date(new Date(`${today}T00:00:00Z`).getTime() + 3 * 86400000)
      .toISOString()
      .slice(0, 10);
  await page.getByLabel('Notice end date (exclusive)', { exact: true }).fill(end);
  await page.getByLabel('Notice audience type', { exact: true }).selectOption('Subject');
  await page.getByLabel('Notice teaching assignment', { exact: true }).selectOption(f.assignmentB);
  await page
    .getByLabel('Notice creation reason', { exact: true })
    .fill('Synthetic browser publication preparation');
  await page.getByRole('button', { name: 'Save private notice draft', exact: true }).click();
  const article = page.getByRole('article', { name: title, exact: true });
  await expect(article).toBeVisible();
  await article.getByText('Read notice', { exact: true }).click();
  await article.getByLabel('Synthetic private text file', { exact: true }).setInputFiles({
    name: 'notice.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Synthetic browser private notice file'),
  });
  await article.getByRole('button', { name: 'Upload into quarantine', exact: true }).click();
  await expect(article.getByText(/notice.txt.*Quarantined \/ Pending/)).toBeVisible();
  await article.getByRole('button', { name: 'Scan synthetic text', exact: true }).click();
  await expect(
    article.getByRole('link', { name: 'Download notice.txt', exact: true }),
  ).toBeVisible();
  const href = await article
    .getByRole('link', { name: 'Download notice.txt', exact: true })
    .getAttribute('href');
  await article
    .getByLabel(`Notice transition reason ${title}`, { exact: true })
    .fill('Synthetic submit notice for independent review');
  await article.getByRole('button', { name: 'Apply notice transition', exact: true }).click();
  await expect(article.getByText('In review', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.reviewer);
  await page.goto('/communications');
  await article.getByText('Read and review notice', { exact: true }).click();
  await article
    .getByLabel(`Notice review decision ${title}`, { exact: true })
    .selectOption('Publish');
  await article
    .getByLabel(`Notice review reason ${title}`, { exact: true })
    .fill('Synthetic independently authorize class notice');
  await article.getByRole('button', { name: 'Record notice review', exact: true }).click();
  await expect(article).toHaveCount(0);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.studentLogin);
  await page.goto('/communications');
  await expect(article).toBeVisible();
  await expect(article.getByText('Active', { exact: true })).toBeVisible();
  expect((await page.request.get(href!)).status()).toBe(200);
  await expect
    .poll(
      async () =>
        (await (await page.request.get('/api/communications/inbox')).json()).data.unread as number,
    )
    .toBeGreaterThan(0);
  await page.getByRole('button', { name: /^Notifications \(/ }).click();
  const inbox = page.getByRole('region', { name: 'Private notification inbox', exact: true });
  await inbox.getByRole('button', { name: 'Refresh notification inbox', exact: true }).click();
  await expect(inbox.getByRole('link', { name: title, exact: true })).toBeVisible();
  await inbox.getByRole('button', { name: 'Mark notification read', exact: true }).first().click();
  await expect(inbox.getByText(/^Read /)).toBeVisible();
  await inbox.getByRole('link', { name: title, exact: true }).click();
  await expect(page).toHaveURL(/communications\?record=/);
  await expect(article).toBeVisible();
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `../../docs/evidence/erp/phase08/notice-${width}.png`,
      fullPage: true,
    });
  }
  await page.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') });
  expect(
    await page.evaluate(async () => {
      const axe = (
        window as unknown as {
          axe: { run: () => Promise<{ violations: { id: string; impact: string }[] }> };
        }
      ).axe;
      return (await axe.run()).violations.filter((v) => ['serious', 'critical'].includes(v.impact));
    }),
  ).toEqual([]);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.outsider);
  expect((await page.request.get(href!)).status()).toBe(404);
  await page.goto('/communications');
  await expect(article).toHaveCount(0);
});
test('reporter uploads evidence, Clerk triages and resolves with private internal thread, reporter closes', async ({
  page,
}) => {
  const f = fixture(),
    title = `Synthetic Browser Support ${f.prefix}`;
  await signInDemo(page, f.studentLogin);
  await openSupport(page);
  await page.getByRole('button', { name: 'New ticket', exact: true }).click();
  await page.getByLabel('Problem category', { exact: true }).selectOption('Technical');
  await page.getByLabel('Ticket title', { exact: true }).fill(title);
  await page
    .getByLabel('Ticket details', { exact: true })
    .fill('Synthetic browser technical problem description');
  await page.getByRole('button', { name: 'Create private support ticket', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Private support case recorded.' }),
  ).toBeVisible();
  const data = (await (await page.request.get('/api/communications/view')).json()).data;
  const record = data.tickets.find((t: { title: string }) => t.title === title) as {
    reference: string;
    _id: string;
  };
  expect(record).toBeTruthy();
  const article = page.getByRole('article', { name: record.reference, exact: true });
  await expect(article).toBeVisible();
  await article.getByText('View ticket', { exact: true }).click();
  await article.getByLabel('Synthetic private text file', { exact: true }).setInputFiles({
    name: 'evidence.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Synthetic browser support evidence'),
  });
  await article.getByRole('button', { name: 'Upload into quarantine', exact: true }).click();
  await expect(article.getByText(/evidence.txt.*Quarantined \/ Pending/)).toBeVisible();
  await article.getByRole('button', { name: 'Scan synthetic text', exact: true }).click();
  await expect(
    article.getByRole('link', { name: 'Download evidence.txt', exact: true }),
  ).toBeVisible();
  const href = await article
    .getByRole('link', { name: 'Download evidence.txt', exact: true })
    .getAttribute('href');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.clerk);
  await openSupport(page);
  await article.getByText('View and assign ticket', { exact: true }).click();
  await expect(
    article.getByRole('link', { name: 'Download evidence.txt', exact: true }),
  ).toHaveCount(0);
  await article
    .getByLabel(`Assigned handler ${record.reference}`, { exact: true })
    .selectOption(f.clerk.id);
  await article
    .getByLabel(`Triage reason ${record.reference}`, { exact: true })
    .fill('Synthetic office support responsibility');
  await article
    .getByRole('button', { name: 'Assign private support handler', exact: true })
    .click();
  await expect(
    article.getByRole('link', { name: 'Download evidence.txt', exact: true }),
  ).toBeVisible();
  expect((await page.request.get(href!)).status()).toBe(200);
  await article
    .getByLabel(`Next ticket state ${record.reference}`, { exact: true })
    .selectOption('InProgress');
  await article
    .getByLabel(`Ticket state reason ${record.reference}`, { exact: true })
    .fill('Synthetic assigned handler investigation');
  await article.getByRole('button', { name: 'Apply ticket state', exact: true }).click();
  await expect(article.getByText('In progress', { exact: true })).toBeVisible();
  await article
    .getByLabel(`Synthetic ticket update ${record.reference}`, { exact: true })
    .fill('Synthetic internal handler diagnosis');
  await article
    .getByLabel(`Thread visibility ${record.reference}`, { exact: true })
    .selectOption('Internal');
  await article.getByRole('button', { name: 'Append private ticket update', exact: true }).click();
  await expect(
    article.getByText('Synthetic internal handler diagnosis', { exact: true }),
  ).toBeVisible();
  await article
    .getByLabel(`Synthetic ticket update ${record.reference}`, { exact: true })
    .fill('Synthetic reporter-visible resolution detail');
  await article
    .getByLabel(`Thread visibility ${record.reference}`, { exact: true })
    .selectOption('Public');
  await article.getByRole('button', { name: 'Append private ticket update', exact: true }).click();
  await expect(
    article.getByText('Synthetic reporter-visible resolution detail', { exact: true }),
  ).toBeVisible();
  await article
    .getByLabel(`Next ticket state ${record.reference}`, { exact: true })
    .selectOption('Resolved');
  await article.getByRole('button', { name: 'Apply ticket state', exact: true }).click();
  await expect(article.getByText('Resolved', { exact: true })).toBeVisible();
  await page.screenshot({
    path: '../../docs/evidence/erp/phase08/handler-thread.png',
    fullPage: true,
  });
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.studentLogin);
  await openSupport(page);
  await article.getByText('View ticket', { exact: true }).click();
  await expect(
    article.getByText('Synthetic internal handler diagnosis', { exact: true }),
  ).toHaveCount(0);
  await expect(
    article.getByText('Synthetic reporter-visible resolution detail', { exact: true }),
  ).toBeVisible();
  await article
    .getByLabel(`Next ticket state ${record.reference}`, { exact: true })
    .selectOption('Closed');
  await article
    .getByLabel(`Ticket state reason ${record.reference}`, { exact: true })
    .fill('Synthetic reporter accepts resolution');
  await article.getByRole('button', { name: 'Apply ticket state', exact: true }).click();
  await expect(article.getByText('Closed', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.otherStudentLogin);
  expect((await page.request.get(`/api/communications/tickets/${record._id}`)).status()).toBe(404);
  expect((await page.request.get(href!)).status()).toBe(404);
});
test('sensitive academic case stays hidden from generic Principal until explicit binding and reporter routing', async ({
  page,
}) => {
  const f = fixture(),
    title = `Synthetic Browser Academic ${f.prefix}`;
  await signInDemo(page, f.otherStudentLogin);
  await openSupport(page);
  await page.getByRole('button', { name: 'New ticket', exact: true }).click();
  await page.getByLabel('Problem category', { exact: true }).selectOption('Academic');
  await page.getByLabel('Ticket title', { exact: true }).fill(title);
  await page
    .getByLabel('Ticket details', { exact: true })
    .fill('Synthetic confidential academic problem details');
  await page.getByRole('button', { name: 'Create private support ticket', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Private support case recorded.' }),
  ).toBeVisible();
  const view = (await (await page.request.get('/api/communications/view')).json()).data,
    t = view.tickets.find((t: { title: string }) => t.title === title);
  expect(t.routing).toBe('PolicyPending');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.admin);
  await page.goto('/communications?view=settings');
  expect((await page.request.get(`/api/communications/tickets/${t._id}`)).status()).toBe(404);
  await page.getByLabel('Sensitive handler category', { exact: true }).selectOption('Academic');
  await page.getByLabel('Sensitive handler account', { exact: true }).selectOption(f.clerk.id);
  await page
    .getByLabel('Handler binding reason', { exact: true })
    .fill('Synthetic explicit academic handler binding');
  await page.getByRole('button', { name: 'Bind synthetic sensitive handler', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Private record saved' })).toBeVisible();
  expect((await page.request.get(`/api/communications/tickets/${t._id}`)).status()).toBe(404);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await signInDemo(page, f.otherStudentLogin);
  await openSupport(page);
  const article = page.getByRole('article', { name: t.reference, exact: true });
  await article.getByText('View ticket', { exact: true }).click();
  await article
    .getByLabel(`Routing reason ${t.reference}`, { exact: true })
    .fill('Synthetic reporter requests designated handler');
  await article.getByRole('button', { name: 'Request designated routing', exact: true }).click();
  await expect(
    article.getByText(/Academic · .* · Assigned to an authorized handler/),
  ).toBeVisible();
  const response = await post(page, `tickets/${t._id}/reply`, {
    version: 2,
    text: 'Synthetic forged private internal note',
    visibility: 'Internal',
  });
  expect(response.status()).toBe(409);
});
