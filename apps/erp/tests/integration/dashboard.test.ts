import { beforeAll, afterAll, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server';
import { database, connection } from '@/server/db';
import { SCHOOL, type ScopeAssignment } from '@/server/identity/types';
import { dashboardView } from '@/server/dashboard/service';
import { GET } from '@/app/api/dashboard/route';
import { communicationView } from '@/server/communications/service';
import type { Ticket } from '@/server/communications/schema';
import { signedIdentity, guardTestDatabase, beginIdentityFixtureBatch } from '../fixtures';
let student: Awaited<ReturnType<typeof signedIdentity>>,
  teacher: typeof student,
  clerk: typeof student,
  principal: typeof student,
  staff: typeof student,
  limited: typeof student;
beforeAll(async () => {
  await guardTestDatabase();
  await beginIdentityFixtureBatch();
  student = await signedIdentity('Student');
  teacher = await signedIdentity('Teacher');
  clerk = await signedIdentity('Clerk');
  principal = await signedIdentity('Principal');
  staff = await signedIdentity('Staff');
  limited = await signedIdentity('Principal', { actions: ['profile.read'] });
});
afterAll(async () => {
  await (await connection()).close();
});
const dates = { from: '2026-10-01', to: '2026-10-21' };
it('counts over1000 retained allocations exactly and pages/searches gaps without widening Teacher scope', async () => {
  const monitor = await signedIdentity('Principal', {
      actions: ['schedule.read', 'schedule.manage'],
    }),
    assigned = await signedIdentity('Teacher', { actions: ['schedule.read'] }),
    otherUser = randomUUID(),
    sectionId = randomUUID(),
    subjectId = randomUUID(),
    db = await database(),
    rows: ScopeAssignment[] = Array.from({ length: 1006 }, (_, i) => ({
      _id: randomUUID(),
      schoolId: SCHOOL,
      userId: i === 0 ? assigned.id : otherUser,
      sectionId,
      subjectId,
      validFrom: '2026-11-01',
      validUntil: '2026-11-02',
      revoked: false,
    }));
  await db.collection<ScopeAssignment>('scopeAssignments').insertMany(rows);
  const range = { from: '2026-11-01', to: '2026-11-01', sectionId },
    first = await dashboardView(monitor.context, range),
    second = await dashboardView(monitor.context, { ...range, page: 2 });
  expect(first.cards.find((c) => c.label === 'Effective teaching allocations')?.value).toBe('1006');
  expect(first.total).toBe(1006);
  expect(first.exceptions).toHaveLength(25);
  expect(first.hasNext).toBe(true);
  expect(second.exceptions).toHaveLength(25);
  expect(second.exceptions.some((e) => first.exceptions.some((f) => f.id === e.id))).toBe(false);
  const exact = await dashboardView(monitor.context, { ...range, search: rows[1005]._id });
  expect(exact.total).toBe(1);
  expect(exact.exceptions.map((e) => e.id)).toEqual([rows[1005]._id]);
  expect((await dashboardView(monitor.context, { ...range, search: '.*' })).total).toBe(0);
  const own = await dashboardView(assigned.context, range);
  expect(own.cards.find((c) => c.label === 'Effective teaching allocations')?.value).toBe('1');
  expect(own.exceptions.map((e) => e.id)).toEqual([rows[0]._id]);
  const denied = await dashboardView(limited.context, { from: range.from, to: range.to });
  expect(denied.cards).toEqual([]);
  expect(denied.exceptions).toEqual([]);
});
it('rejects anonymous API, unassigned role, modelled actor fields and oversized date ranges', async () => {
  expect((await GET(new NextRequest('https://127.0.0.2:3443/api/dashboard'))).status).toBe(401);
  await expect(
    dashboardView(student.context, { role: 'Principal', ...dates }),
  ).rejects.toMatchObject({ status: 403 });
  await expect(dashboardView(student.context, { actorId: principal.id })).rejects.toThrow();
  await expect(
    dashboardView(student.context, { from: '2026-01-01', to: '2026-10-01' }),
  ).rejects.toMatchObject({ status: 400 });
});
it('produces distinct five-role journeys and no invented unconfigured employee shifts', async () => {
  for (const person of [student, teacher, clerk, principal, staff]) {
    const view = await dashboardView(person.context, dates);
    expect(view.syntheticOnly).toBe(true);
    expect(view.roles).toContain(view.role);
    expect(view.journeys.some((j) => j.href === '/communications')).toBe(true);
  }
  const s = await dashboardView(student.context, dates);
  expect(s.journeys.some((j) => j.href === '/payroll')).toBe(false);
  const t = await dashboardView(teacher.context, dates);
  expect(t.journeys.some((j) => j.href === '/fees')).toBe(false);
  expect(
    (await dashboardView(staff.context, dates)).cards.find((c) => c.label === 'Own shifts')?.value,
  ).toBe('Not configured');
});
it('requires actual school grants for Principal summaries and rejects guessed section', async () => {
  const v = await dashboardView(limited.context, dates);
  expect(v.cards).toEqual([]);
  expect(v.exceptions).toEqual([]);
  await expect(
    dashboardView(student.context, { ...dates, sectionId: randomUUID() }),
  ).rejects.toMatchObject({ status: 403 });
});
it('reconciles operational counts and paginates/searches exact source IDs without private fields', async () => {
  const db = await database(),
    v = await dashboardView(clerk.context, dates);
  const expected = await db
    .collection('financeApprovals')
    .countDocuments({ schoolId: SCHOOL, state: 'Pending' });
  expect(v.cards.find((c) => c.label === 'Pending fee approvals')?.value).toBe(String(expected));
  expect(v.exceptions.length).toBeLessThanOrEqual(25);
  const text = JSON.stringify(v);
  expect(text).not.toContain('passwordHash');
  expect(text).not.toContain('reasonEncrypted');
  expect(text).not.toContain('mfaEncrypted');
  if (v.exceptions.length) {
    const e = v.exceptions[0],
      search = await dashboardView(clerk.context, { ...dates, search: e.id });
    expect(search.exceptions.every((x) => x.id === e.id)).toBe(true);
  }
});
it('reacts to live role grant revocation without trusting the selected role', async () => {
  const own = await signedIdentity('Teacher');
  await dbRevoke();
  async function dbRevoke() {
    await (
      await database()
    )
      .collection('roleAssignments')
      .updateMany({ userId: own.id }, { $set: { enabled: false } });
  }
  await expect(dashboardView(own.context, { role: 'Teacher' })).rejects.toMatchObject({
    status: 401,
  });
});
it('paginates more than 200 retained own cases with exact counts, isolated peers and focused deep links', async () => {
  const owner = await signedIdentity('Student'),
    db = await database();
  const now = new Date();
  const rows: Ticket[] = Array.from({ length: 205 }, () => ({
    _id: randomUUID(),
    schoolId: SCHOOL,
    version: 1,
    reference: `DEMO-${randomUUID()}`,
    category: 'General',
    title: 'Synthetic pagination regression',
    body: 'Synthetic private fixture body',
    reporterId: owner.id,
    assigneeIds: [],
    state: 'Open',
    routing: 'NeedsTriage',
    createdAt: now,
    updatedAt: now,
  }));
  await db.collection<Ticket>('supportTickets').insertMany(rows);
  const first = await communicationView(owner.context),
    second = await communicationView(owner.context, undefined, { ticketPage: 2 });
  expect(first.ticketTotal).toBe(205);
  expect(first.tickets).toHaveLength(50);
  expect(second.tickets).toHaveLength(50);
  expect(new Set([...first.tickets, ...second.tickets].map((t) => t._id)).size).toBe(100);
  expect(
    (await communicationView(student.context)).tickets.some((t) =>
      rows.some((r) => r._id === t._id),
    ),
  ).toBe(false);
  const last = rows.find((r) => !first.tickets.some((t) => t._id === r._id))!;
  expect(
    (await communicationView(owner.context, last._id)).tickets.some((t) => t._id === last._id),
  ).toBe(true);
  expect(
    (await dashboardView(owner.context, dates)).cards.find(
      (c) => c.label === 'Visible support cases',
    )?.value,
  ).toBe('205');
}, 60000);
