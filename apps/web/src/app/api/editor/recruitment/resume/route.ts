import { endpoint } from '@/lib/http';
import { requirePrivateAccess } from '@/lib/auth/session';
import { JobApplication, PrivateAccessAudit } from '@/models/private-submissions';
import { AppError } from '@/lib/errors';
import { z } from '@/lib/validation/runtime';
export const GET = endpoint(async (request) => {
  const actor = await requirePrivateAccess('recruitment');
  const reference = z
    .string()
    .max(50)
    .regex(/^JOB-[a-f0-9-]{36}$/)
    .parse(new URL(request.url).searchParams.get('reference'));
  const row = await JobApplication.findOne({ reference }).select('+resume');
  if (!row?.resume) throw new AppError('NOT_FOUND', 404, 'Document not found.');
  await PrivateAccessAudit.create({ actorId: actor._id, reference, action: 'resume-download' });
  return new Response(new Uint8Array(row.resume.bytes), {
    headers: {
      'Content-Type': row.resume.mime,
      'Content-Disposition': `attachment; filename="resume.${row.resume.mime === 'application/pdf' ? 'pdf' : 'docx'}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "sandbox; default-src 'none'",
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
});
