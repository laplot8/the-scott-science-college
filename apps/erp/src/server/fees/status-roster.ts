import 'server-only';
import { database } from '../db';
import { authorize } from '../identity/policy';
import { SCHOOL, type Context } from '../identity/types';
import {
  feeStudentSearch,
  feeStudentSearchLimit,
  feeStudentSearchResponse,
} from './status-contract';

export async function searchFeeStudents(context: Context, raw: unknown) {
  const { q, period } = feeStudentSearch.parse(raw);
  const db = await database();
  const target = { _id: SCHOOL, schoolId: SCHOOL, effectiveDate: period };
  const guard = async () => {
    await authorize(context, 'fees.status.read', target, { db });
    await authorize(context, 'registry.roster', target, { db });
  };
  await guard();

  const match = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const rows = await db
    .collection('registryRecords')
    .aggregate(
      [
        {
          $match: {
            schoolId: SCHOOL,
            active: true,
            'data.kind': 'Student',
            $or: [{ 'data.name': match }, { 'data.code': match }],
          },
        },
        {
          $lookup: {
            from: 'enrollments',
            localField: '_id',
            foreignField: 'studentId',
            as: 'eligible',
            pipeline: [
              { $match: { schoolId: SCHOOL, start: { $lte: period }, end: { $gt: period } } },
              { $limit: 1 },
              { $project: { _id: 1 } },
            ],
          },
        },
        { $match: { 'eligible.0': { $exists: true } } },
        { $sort: { 'data.name': 1, 'data.code': 1, _id: 1 } },
        { $limit: feeStudentSearchLimit + 1 },
        { $project: { _id: 0, studentId: '$_id', name: '$data.name', code: '$data.code' } },
      ],
      { maxTimeMS: 3000 },
    )
    .toArray();
  await guard();

  return feeStudentSearchResponse.parse({
    period,
    rows: rows.slice(0, feeStudentSearchLimit),
    more: rows.length > feeStudentSearchLimit,
  });
}
