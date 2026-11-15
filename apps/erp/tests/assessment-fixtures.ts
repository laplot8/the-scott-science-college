import 'server-only';
import { randomUUID } from 'node:crypto';
import type { Context } from '@/server/identity/types';
import { createRecord } from '@/server/registry/service';
import { database } from '@/server/db';
import type { RegistryRecord } from '@/server/registry/schema';
import { attendanceFixture } from './attendance-fixtures';
export async function assessmentFixture(
  context: Context,
  existing?: Awaited<ReturnType<typeof attendanceFixture>>,
) {
  const f = existing ?? (await attendanceFixture(context));
  const old = await (await database()).collection<RegistryRecord>('registryRecords').findOne({
    schoolId: 'scott-local-demo',
    active: true,
    'data.kind': 'Term',
    'data.yearId': f.yearId,
    'data.start': { $lte: '2026-10-19' },
    'data.end': { $gt: '2026-10-19' },
  });
  if (old) return { ...f, termId: old._id };
  const term = await createRecord(
    context,
    {
      data: {
        kind: 'Term',
        code: `DEMO-ASSESS-TERM-${f.prefix}`,
        name: `Synthetic Assessment Term ${f.prefix}`,
        source: 'SyntheticLocal',
        yearId: f.yearId,
        start: '2026-10-19',
        end: '2026-10-20',
      },
      reason: 'Synthetic assessment term fixture',
    },
    randomUUID(),
  );
  return { ...f, termId: term.id };
}
