import 'server-only';
import { cache } from 'react';
import { connectDb } from '@/lib/db/connection';
import { WebsiteRecord } from '@/models/website-record';
import {
  legalDraftSchema,
  privacyTemplate,
  termsTemplate,
  type LegalDraft,
} from '@/lib/content/legal';
import { env } from '@/lib/env';
export function legalReady(value: LegalDraft) {
  if (value.slug === 'terms')
    return (
      value.institutionalReviewConfirmed &&
      value.intellectualPropertyConfirmed &&
      value.submissionConductConfirmed &&
      value.externalLinksConfirmed &&
      !!value.rightsPolicy &&
      !!value.reviewReference
    );
  return (
    value.institutionalReviewConfirmed &&
    value.collectionMappingConfirmed &&
    value.retentionConfirmed &&
    value.processorsConfirmed &&
    value.minorsConfirmed &&
    value.contactConfirmed &&
    !!value.retentionPolicy &&
    !!value.processorRegister &&
    !!value.privacyContact &&
    !!value.minorPolicy &&
    !!value.reviewReference
  );
}
export const localLegalPreview = () =>
  env().NODE_ENV !== 'production' &&
  ['localhost', '127.0.0.1'].includes(new URL(env().APP_URL).hostname);
export const getLegal = cache(async (kind: 'privacy' | 'terms') => {
  await connectDb();
  const row = await WebsiteRecord.findOne({ kind, slug: kind }).sort({
    updatedAt: -1,
  });
  const parsed = legalDraftSchema.safeParse(row?.content),
    value = parsed.success ? parsed.data : null;
  const approved =
    !!row &&
    row.state === 'published' &&
    !row.needsVerification &&
    !!row.approvedAt &&
    !!row.approvedBy &&
    !!value &&
    !value.developmentOnly &&
    !!value.sourceReference &&
    !!value.publishedAt &&
    Date.parse(value.publishedAt) <= Date.now() &&
    (!value.expiresAt || Date.parse(value.expiresAt) > Date.now()) &&
    legalReady(value);
  const content = approved
    ? value!
    : localLegalPreview()
      ? (value ?? (kind === 'privacy' ? privacyTemplate() : termsTemplate()))
      : null;
  return {
    approved,
    updatedAt: approved ? row?.updatedAt.toISOString() : undefined,
    content: content
      ? {
          title: content.title,
          slug: content.slug,
          introduction: content.introduction,
          revisionLabel: content.revisionLabel,
          effectiveDate: content.effectiveDate,
          revisedDate: content.revisedDate,
          sections: content.sections,
        }
      : null,
  };
});
export const getPrivacy = () => getLegal('privacy');
export const getTerms = () => getLegal('terms');
