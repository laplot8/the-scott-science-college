import 'server-only';
import { randomUUID } from 'node:crypto';
import { config } from '@/server/config';
import { database } from '@/server/db';
import { localDate } from '@/server/identity/policy';
import type { Context } from '@/server/identity/types';
import type { RegistryRecord } from '@/server/registry/schema';
import type { Occurrence, Timetable, Setting } from '@/server/scheduling/schema';
import { addDays } from '@/server/scheduling/schema';
import { saveSetting, createDraft, publishDraft } from '@/server/scheduling/service';
import { guardTestDatabase } from './fixtures';

export function browserLearningDates(today: string, yearStart: string, yearEnd: string) {
  if (
    ![today, yearStart, yearEnd].every((v) => /^\d{4}-\d{2}-\d{2}$/.test(v)) ||
    today < yearStart ||
    addDays(today, 1) > yearEnd
  )
    throw Error('SYNTHETIC_BROWSER_CALENDAR_ROLLOVER_REQUIRED');
  const historical = '2026-10-19';
  const day = today >= historical && today <= addDays(historical, 7) ? historical : today;
  return { day, end: addDays(day, 1), publish: `${day}T00:00`, due: `${addDays(today, 2)}T18:00` };
}

export async function browserLearningFixture(
  context: Context,
  f: {
    yearId: string;
    assignmentB: string;
    period2: string;
    roomId: string;
    lessonId: string;
    prefix: string;
  },
) {
  await guardTestDatabase();
  const c = config();
  if (c.ERP_MODE !== 'LOCAL_TEST' || c.ERP_DATABASE_NAME !== 'scott_erp_test_e2e')
    throw Error('E2E_ONLY');
  const db = await database();
  const year = await db.collection<RegistryRecord>('registryRecords').findOne({ _id: f.yearId });
  if (!year || year.data.kind !== 'AcademicYear' || year.data.state !== 'Active')
    throw Error('ACTIVE_SYNTHETIC_YEAR_REQUIRED');
  const dates = browserLearningDates(localDate(), year.data.start, year.data.end);
  if (dates.day === '2026-10-19') return { ...dates, lessonId: f.lessonId };
  // Add a fresh canonical synthetic publication. Never move existing occurrences,
  // widen policy windows or remove retained academic/financial history.
  const calendar = await db.collection<Setting>('scheduleSettings').findOne({
    schoolId: 'scott-local-demo',
    'data.kind': 'SchoolDayCalendar',
    'data.yearId': f.yearId,
    'data.date': dates.day,
  });
  if (
    calendar &&
    (calendar.data.kind !== 'SchoolDayCalendar' || calendar.data.status !== 'TeachingDay')
  )
    throw Error('EXISTING_SYNTHETIC_CALENDAR_CONFLICT');
  if (!calendar)
    await saveSetting(
      context,
      {
        data: {
          kind: 'SchoolDayCalendar',
          code: `DEMO-BROWSER-${dates.day}`,
          name: 'Synthetic browser learning day',
          source: 'SyntheticLocal',
          yearId: f.yearId,
          date: dates.day,
          status: 'TeachingDay',
        },
        reason: 'Fresh synthetic browser learning prerequisite',
      },
      randomUUID(),
    );
  const prior = await db.collection<Timetable>('timetableVersions').findOne({
    schoolId: 'scott-local-demo',
    yearId: f.yearId,
    state: 'Published',
    start: dates.day,
    end: dates.end,
  });
  const draft = await createDraft(
    context,
    {
      yearId: f.yearId,
      name: `Synthetic browser learning ${f.prefix}`,
      start: dates.day,
      end: dates.end,
      slots: [
        {
          slotId: randomUUID(),
          assignmentId: f.assignmentB,
          date: dates.day,
          periodId: f.period2,
          roomId: f.roomId,
        },
      ],
      ...(prior ? { basedOn: prior._id } : {}),
      reason: 'Fresh bounded browser learning timetable',
    },
    randomUUID(),
  );
  const head = await publishDraft(
    context,
    draft.id,
    {
      expectedVersion: 1,
      reason: 'Publish canonical synthetic browser learning lesson',
    },
    randomUUID(),
  );
  const lesson = await db.collection<Occurrence>('scheduleOccurrences').findOne({
    versionId: head.id,
    assignmentId: f.assignmentB,
  });
  if (!lesson) throw Error('SYNTHETIC_LEARNING_LESSON_MISSING');
  return { ...dates, lessonId: lesson._id };
}
