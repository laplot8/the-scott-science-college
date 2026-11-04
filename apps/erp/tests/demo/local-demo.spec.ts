import { test, expect, type Page } from '@playwright/test';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { mfaCode } from '../e2e/helpers';
type Login = {
  key: string;
  role: string;
  id: string;
  email: string;
  password: string;
  mfaSecret?: string;
};
const packet = JSON.parse(readFileSync('../../.local/erp/demo-v1-credentials.json', 'utf8')) as {
    version: number;
    syntheticOnly: boolean;
    accounts: Login[];
  },
  manifest = JSON.parse(readFileSync('../../.local/erp/demo-v1-manifest.json', 'utf8')) as {
    version: number;
    anchor: string;
    ids: Record<string, string>;
  },
  origin = 'https://127.0.0.2:3443';
if (
  packet.version !== 1 ||
  !packet.syntheticOnly ||
  manifest.version !== 1 ||
  packet.accounts.some((a) => !a.email.endsWith('@demo.scott.test'))
)
  throw Error('SYNTHETIC_DEMO_PACKET_REQUIRED');
async function sign(page: Page, key: string) {
  const account = packet.accounts.find((a) => a.key === key)!;
  const r = await page.request.post('/api/identity/login', {
    headers: { origin },
    data: { email: account.email, password: account.password },
  });
  expect(r.status()).toBe(200);
  let me = (await r.json()).data as { csrf: string };
  if (account.mfaSecret) {
    const response = await page.request.post('/api/identity/mfa/verify', {
      headers: { origin, 'x-csrf-token': me.csrf },
      data: { code: mfaCode(account.mfaSecret) },
    });
    expect(response.status()).toBe(200);
    me = (await response.json()).data;
  }
  return me.csrf;
}
async function data<T>(page: Page, path: string) {
  const r = await page.request.get(path);
  expect(r.status()).toBe(200);
  expect(r.headers()['cache-control']).toContain('no-store');
  return (await r.json()).data as T;
}
const roles = [
  ['student-a', 'Student'],
  ['student-b', 'Student'],
  ['teacher-a', 'Teacher'],
  ['teacher-b', 'Teacher'],
  ['clerk', 'Clerk'],
  ['principal', 'Principal'],
  ['reviewer', 'Principal'],
  ['staff', 'Staff'],
] as const;
for (const [key, role] of roles)
  test(`seeded ${key} has a working private ${role} journey with current record boundaries`, async ({
    page,
  }) => {
    const heading =
      role === 'Student'
        ? 'My student dashboard'
        : role === 'Clerk'
          ? 'My office dashboard'
          : `${role} overview`;
    const csrf = await sign(page, key);
    await page.goto(`/dashboard?role=${role}&from=${manifest.anchor}&to=${manifest.anchor}`);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    const ai = await data<{ externalProcessing: boolean; training: boolean }>(
      page,
      '/api/assistant',
    );
    expect(ai.externalProcessing).toBe(false);
    expect(ai.training).toBe(false);
    if (key.startsWith('student')) {
      const ownId = key === 'student-a' ? manifest.ids.studentA : manifest.ids.studentB,
        peerId = key === 'student-a' ? manifest.ids.studentB : manifest.ids.studentA;
      const fees = await data<{ accounts: { studentId: string }[]; students: unknown[] }>(
        page,
        '/api/fees/view',
      );
      expect(fees.accounts.map((a) => a.studentId)).toEqual([ownId]);
      expect(fees.students).toEqual([]);
      expect((await page.request.get(`/api/registry/records/${peerId}`)).status()).toBe(403);
      expect((await page.request.get(`/api/fees/view?studentId=${peerId}`)).status()).toBe(404);
      const results = await data<{
        rows: { status: string; scoreUnits: number; assessmentId: string }[];
        summary: { totalUnits: number };
      }>(page, `/api/assessments/results?from=${manifest.anchor}&to=${manifest.anchor}`);
      if (key === 'student-a') {
        expect(results.rows).toHaveLength(1);
        expect(results.rows[0].status).toBe('Scored');
        expect(results.rows[0].scoreUnits).toBe(0);
        expect(results.summary.totalUnits).toBe(0);
        await page.goto('/assessments');
        await expect(
          page.getByRole('cell').filter({ hasText: 'Synthetic Demo recorded zero' }),
        ).toBeVisible();
      } else expect(results.rows).toEqual([]);
    }
    if (key.startsWith('teacher')) {
      const other = key === 'teacher-a' ? 'B' : 'A',
        subject = other === 'A' ? manifest.ids.english : manifest.ids.math;
      expect(
        (
          await page.request.get(
            `/api/registry/roster?sectionId=${manifest.ids[`section${other}`]}&subjectId=${subject}&date=${manifest.anchor}`,
          )
        ).status(),
      ).toBe(403);
      expect([403, 404]).toContain((await page.request.get('/api/fees/view')).status());
    }
    if (key === 'clerk') {
      const q = await page.request.post(`/api/fees/${manifest.ids.feeProposal}/review`, {
        headers: { origin, 'x-csrf-token': csrf, 'idempotency-key': crypto.randomUUID() },
        data: {
          version: 1,
          decision: 'Approved',
          reason: 'Synthetic deny self-review acceptance only',
        },
      });
      expect(q.status()).toBe(403);
    }
    if (key === 'principal' || key === 'reviewer') {
      const fees = await data<{ approvals: { _id: string; state: string }[] }>(
        page,
        '/api/fees/view',
      );
      expect(fees.approvals.find((a) => a._id === manifest.ids.feeProposal)?.state).toBe('Pending');
    }
    if (key === 'staff') {
      expect((await page.request.get('/api/payroll/summary')).status()).toBe(403);
      expect((await page.request.get('/api/registry/roster')).status()).not.toBe(200);
    }
    await page.goto(`/dashboard?role=${role}&from=${manifest.anchor}&to=${manifest.anchor}`);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    mkdirSync('../../docs/evidence/erp/phase17', { recursive: true });
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({
        path: `../../docs/evidence/erp/phase17/${key}-${width}.png`,
        fullPage: true,
      });
    }
    expect(
      (
        await page.request.post('/api/identity/logout', {
          headers: { origin, 'x-csrf-token': csrf },
          data: {},
        })
      ).status(),
    ).toBe(200);
  });
test('seeded report reconciles one pupil and recorded zero, stays withheld from students, and downloads privately once', async ({
  page,
}) => {
  const csrf = await sign(page, 'teacher-a');
  const requested = await page.request.post('/api/reports/request', {
    headers: { origin, 'x-csrf-token': csrf, 'idempotency-key': crypto.randomUUID() },
    data: {
      kind: 'StudentPTM',
      sectionId: manifest.ids.sectionA,
      subjectId: manifest.ids.english,
      studentId: manifest.ids.studentA,
      from: manifest.anchor,
      to: manifest.anchor,
    },
  });
  expect(requested.status()).toBe(200);
  const reportId = (await requested.json()).data.id as string;
  let job:
    | { id: string; state: string; total: number; artifacts: { id: string; kind: string }[] }
    | undefined;
  await expect
    .poll(
      async () => {
        const view = await data<{ jobs: NonNullable<typeof job>[] }>(
          page,
          `/api/reports/view?focus=${reportId}`,
        );
        job = view.jobs.find((j) => j.id === reportId);
        return job?.state;
      },
      { timeout: 45000, intervals: [500, 1000, 2000] },
    )
    .toBe('Completed');
  expect(job!.total).toBe(1);
  const artifact = job!.artifacts.find((a) => a.kind === 'StudentPDF');
  expect(artifact).toBeTruthy();
  const grant = await page.request.post('/api/reports/download-grant', {
    headers: { origin, 'x-csrf-token': csrf },
    data: { artifactId: artifact!.id },
  });
  expect(grant.status()).toBe(200);
  const token = (await grant.json()).data.token as string;
  const file = await page.request.get(`/api/reports/download/${artifact!.id}`, {
    headers: { 'X-Report-Download': token },
  });
  expect(file.status()).toBe(200);
  expect(file.headers()['cache-control']).toContain('no-store');
  const bytes = await file.body();
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
  mkdirSync('../../.local/erp/phase17-evidence', { recursive: true });
  writeFileSync('../../.local/erp/phase17-evidence/demo-student.pdf', bytes, { mode: 0o600 });
  expect(
    (
      await page.request.get(`/api/reports/download/${artifact!.id}`, {
        headers: { 'X-Report-Download': token },
      })
    ).status(),
  ).toBe(404);
  await page.request.post('/api/identity/logout', {
    headers: { origin, 'x-csrf-token': csrf },
    data: {},
  });
  await sign(page, 'student-a');
  const own = await data<{ ownReports: unknown[] }>(page, '/api/reports/view');
  expect(own.ownReports).toEqual([]);
});
