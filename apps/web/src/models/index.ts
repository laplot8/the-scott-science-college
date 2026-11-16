import 'server-only';
import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import { WebsiteRecord } from './website-record';
import { EditorialAudit } from './editorial-audit';
import {
  JobApplication,
  PrivateAccessAudit,
  privateAttachmentSchema,
  SupportSession,
} from './private-submissions';
function reuse<S extends Schema>(name: string, schema: S) {
  return mongoose.model<InferSchemaType<S>>(name, schema, undefined, { overwriteModels: false });
}
function model<S extends Schema>(name: string, schema: S) {
  // Mongoose's global registry is untyped; recompile is skipped with explicit schema inference.
  return (mongoose.models[name] as ReturnType<typeof reuse<S>> | undefined) ?? reuse(name, schema);
}
const text = { type: String, trim: true, maxlength: 10000 } as const;
const seo = new Schema(
  { title: { ...text, maxlength: 80 }, description: { ...text, maxlength: 180 } },
  { _id: false },
);
const editorial = {
  title: { ...text, required: true, maxlength: 160 },
  slug: { type: String, required: true, lowercase: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  state: { type: String, enum: ['draft', 'review', 'published', 'archived'], default: 'draft' },
  needsVerification: { type: Boolean, default: true },
  developmentOnly: { type: Boolean, default: false },
  approvedAt: Date,
  approvedBy: { type: Schema.Types.ObjectId, ref: 'EditorialUser' },
  seo,
  publishedAt: Date,
} as const;
function contentSchema(fields: Record<string, unknown>) {
  const schema = new Schema(
    { ...editorial, ...fields },
    { timestamps: true, strict: 'throw', optimisticConcurrency: true },
  );
  schema.index({ slug: 1 }, { unique: true });
  schema.index({ state: 1, needsVerification: 1, publishedAt: -1 });
  schema.pre('validate', function () {
    if (
      this.get('state') === 'published' &&
      (this.get('needsVerification') ||
        this.get('developmentOnly') ||
        !this.get('approvedAt') ||
        !this.get('approvedBy'))
    ) {
      this.invalidate('state', 'Publication requires factual approval and non-development content');
    }
  });
  return schema;
}
export const NewsArticle = model(
  'NewsArticle',
  contentSchema({
    body: text,
    richBody: { type: Schema.Types.Mixed, default: [] },
    authorLabel: { ...text, maxlength: 100 },
    authorKind: { type: String, enum: ['Person', 'Organization'], default: 'Person' },
    contentUpdatedAt: Date,
    excerpt: { ...text, maxlength: 500 },
    categoryId: { type: Schema.Types.ObjectId, ref: 'NewsCategory' },
    assetId: { type: Schema.Types.ObjectId, ref: 'AssetRecord' },
    newsType: {
      type: String,
      enum: ['college-news', 'academic', 'admissions', 'achievements', 'events', 'notices'],
      default: 'college-news',
    },
    featured: { type: Boolean, default: false },
    pinned: { type: Boolean, default: false },
    expiresAt: Date,
    imageCaption: { ...text, maxlength: 300 },
    sourceReference: { ...text, maxlength: 1000 },
  }),
);
NewsArticle.schema.index(
  { title: 'text', excerpt: 'text', body: 'text' },
  { weights: { title: 8, excerpt: 3, body: 1 }, name: 'news_keyword_search' },
);
NewsArticle.schema.index({
  state: 1,
  needsVerification: 1,
  developmentOnly: 1,
  newsType: 1,
  publishedAt: -1,
  _id: -1,
});
NewsArticle.schema.index({ state: 1, categoryId: 1, publishedAt: -1, _id: -1 });
export const NewsCategory = model(
  'NewsCategory',
  contentSchema({ description: text, sourceReference: { ...text, maxlength: 1000 } }),
);
export const Notice = model(
  'Notice',
  contentSchema({
    body: text,
    expiresAt: Date,
    audience: { type: String, enum: ['public'], default: 'public' },
  }),
);
export const GalleryAlbum = model(
  'GalleryAlbum',
  contentSchema({
    description: text,
    eventDate: Date,
    category: {
      type: String,
      enum: ['campus', 'academics', 'events', 'sports', 'other'],
      default: 'other',
    },
    sourceReference: { ...text, maxlength: 1000 },
  }),
);
export const GalleryItem = model(
  'GalleryItem',
  contentSchema({
    albumId: { type: Schema.Types.ObjectId, ref: 'GalleryAlbum', required: true },
    assetId: { type: Schema.Types.ObjectId, ref: 'AssetRecord', required: true },
    caption: text,
    alt: { ...text, required: true },
    sortOrder: { type: Number, default: 0 },
    sourceReference: { ...text, maxlength: 1000 },
  }),
);
GalleryItem.schema.index({ albumId: 1, state: 1, needsVerification: 1, sortOrder: 1, _id: 1 });
GalleryItem.schema.index({ albumId: 1, assetId: 1 }, { unique: true });
GalleryAlbum.schema.index({ state: 1, category: 1, eventDate: -1 });
export const Program = model(
  'Program',
  contentSchema({
    description: text,
    subjects: [String],
    summary: { ...text, maxlength: 500 },
    category: { type: String, enum: ['intermediate', 'associate', 'undergraduate'] },
    combinations: [String],
    intakeStatus: {
      type: String,
      enum: ['unknown', 'open', 'closed', 'upcoming'],
      default: 'unknown',
    },
    sortOrder: { type: Number, default: 0, min: 0, max: 10000 },
    assetId: { type: Schema.Types.ObjectId, ref: 'AssetRecord' },
    imageCaption: { ...text, maxlength: 300 },
    sourceReference: { ...text, maxlength: 1000 },
    dedupeKey: { type: String, maxlength: 320 },
    eligibility: text,
    duration: text,
    structure: { ...text, maxlength: 2000 },
    studyGoals: [String],
    pathways: [String],
    facilities: [String],
    faqs: { type: [new Schema({ question: String, answer: String }, { _id: false })], default: [] },
    accreditation: { ...text, maxlength: 500 },
    affiliation: text,
    admissionsOpen: { type: Boolean, default: false },
  }),
);
Program.schema.index({ dedupeKey: 1 }, { unique: true, sparse: true });
Program.schema.index({ state: 1, category: 1, sortOrder: 1, _id: 1 });
export const FacultyProfile = model(
  'FacultyProfile',
  contentSchema({
    biography: text,
    position: text,
    department: { ...text, maxlength: 120 },
    specialty: { ...text, maxlength: 200 },
    currentAppointmentVerified: { type: Boolean, default: false },
    portraitApprovalConfirmed: { type: Boolean, default: false },
    verifiedUntil: Date,
    legacyImageSource: { type: String, select: false },
    privateContact: { type: String, select: false },
    email: { type: String, select: false },
    qualifications: [String],
    assetId: { type: Schema.Types.ObjectId, ref: 'AssetRecord' },
    consentApproved: { type: Boolean, default: false },
    homeIntroduction: { type: Boolean, default: false },
    leadershipGroup: { type: String, enum: ['board', 'administration', 'coordination'] },
    appointmentYear: { type: Number, min: 1900, max: 2200 },
    sourceReference: { ...text, maxlength: 1000 },
  }),
);
export const Vacancy = model(
  'Vacancy',
  contentSchema({
    description: text,
    requirements: [String],
    closesAt: Date,
    summary: { ...text, maxlength: 500 },
    location: { ...text, maxlength: 200 },
    category: { type: String, enum: ['academic', 'administration', 'campus-support'] },
    employmentType: { type: String, enum: ['full-time', 'part-time', 'contract', 'temporary'] },
    recruitmentStatus: { type: String, enum: ['open', 'closed'], default: 'closed' },
    applicationGuidance: { ...text, maxlength: 1500 },
    sourceReference: { ...text, maxlength: 1000 },
  }),
);
FacultyProfile.schema.index({
  state: 1,
  currentAppointmentVerified: 1,
  verifiedUntil: 1,
  department: 1,
});
Vacancy.schema.index({ state: 1, recruitmentStatus: 1, closesAt: 1, category: 1 });
const submissionFields = {
  reference: { type: String, required: true },
  name: { type: String, required: true, maxlength: 100, select: false },
  email: { type: String, required: true, lowercase: true, select: false },
  phone: { type: String, maxlength: 25, select: false },
  message: { type: String, maxlength: 4000, select: false },
  consent: { type: Boolean, required: true },
  idempotencyKey: { type: String, required: true, select: false },
  fingerprint: { type: String, required: true, select: false },
  payloadHash: { type: String, required: true, select: false },
  status: { type: String, enum: ['received', 'in-review', 'closed'], default: 'received' },
  notificationStatus: { type: String, enum: ['pending', 'sent'], default: 'pending' },
  notificationSentAt: Date,
} as const;
function submissionSchema(extra: Record<string, unknown> = {}) {
  const schema = new Schema(
    { ...submissionFields, ...extra },
    { timestamps: true, strict: 'throw' },
  );
  schema.index({ idempotencyKey: 1 }, { unique: true });
  schema.index({ fingerprint: 1 }, { unique: true });
  schema.index({ reference: 1 }, { unique: true });
  schema.index({ status: 1, createdAt: -1 });
  schema.index({ notificationStatus: 1, createdAt: 1 });
  return schema;
}
export const ContactInquiry = model(
  'ContactInquiry',
  submissionSchema({
    category: {
      type: String,
      enum: ['general', 'admissions', 'programs', 'visit', 'other'],
      default: 'general',
    },
    subject: { type: String, maxlength: 160, select: false },
    acknowledgmentStatus: { type: String, enum: ['pending', 'sent'], default: 'pending' },
    acknowledgmentSentAt: Date,
    deliveryLeaseUntil: { type: Date, select: false },
    reviewVersion: { type: Number, default: 0 },
    reviewHistory: {
      type: [
        new Schema(
          { at: Date, actorId: Schema.Types.ObjectId, status: String, note: String },
          { _id: false },
        ),
      ],
      default: [],
      select: false,
    },
  }),
);
export const SupportTicket = model(
  'SupportTicket',
  submissionSchema({
    pageUrl: { type: String, select: false },
    contractVersion: { type: Number, default: 1 },
    name: { type: String, maxlength: 100, default: '', select: false },
    category: {
      type: String,
      enum: [
        'content',
        'accessibility',
        'technical',
        'other',
        'website-bug',
        'admission-inquiry',
        'incorrect-information',
        'accessibility-issue',
        'website-media-content',
      ],
    },
    subject: { type: String, maxlength: 160, select: false },
    status: {
      type: String,
      enum: ['received', 'in-review', 'in_progress', 'awaiting_information', 'resolved', 'closed'],
      default: 'received',
    },
    reviewVersion: { type: Number, default: 0 },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'EditorialUser', select: false },
    screenshot: { type: privateAttachmentSchema, select: false },
    hasScreenshot: { type: Boolean, default: false },
    consentAt: Date,
    deliveryLeaseUntil: { type: Date, select: false },
    events: {
      type: [
        new Schema(
          {
            id: { type: String, required: true },
            type: {
              type: String,
              enum: ['status', 'public_reply', 'internal_note', 'assignment'],
              required: true,
            },
            at: { type: Date, required: true },
            actorId: { type: Schema.Types.ObjectId, ref: 'EditorialUser' },
            assignedTo: { type: Schema.Types.ObjectId, ref: 'EditorialUser' },
            body: { type: String, maxlength: 3000 },
            status: String,
            notificationStatus: {
              type: String,
              enum: ['none', 'pending', 'sent'],
              default: 'none',
            },
          },
          { _id: false },
        ),
      ],
      default: [],
      select: false,
    },
  }),
);
SupportTicket.schema.index({ contractVersion: 1, status: 1, createdAt: -1 });
SupportTicket.schema.index({ 'events.notificationStatus': 1, createdAt: 1 });
export const AdmissionApplication = model(
  'AdmissionApplication',
  submissionSchema({
    programId: { type: Schema.Types.ObjectId, ref: 'Program', required: true },
    contractVersion: { type: Number, default: 1 },
    programTitle: { type: String, maxlength: 160 },
    programSlug: { type: String, maxlength: 160 },
    combination: { type: String, maxlength: 300 },
    subjects: [String],
    guardian: {
      type: new Schema({ name: String, relationship: String, phone: String }, { _id: false }),
      select: false,
    },
    academics: {
      type: [
        new Schema(
          { exam: String, board: String, year: Number, totalMarks: Number, obtainedMarks: Number },
          { _id: false },
        ),
      ],
      select: false,
    },
    policyRevision: { type: String, maxlength: 80, select: false },
    policySnapshot: { type: String, maxlength: 12000, select: false },
    guardianConsent: { type: Boolean, select: false },
    retentionReviewAt: Date,
    applicantStatus: {
      type: String,
      enum: ['received', 'under-review', 'additional-information', 'approved', 'declined'],
      default: 'received',
    },
    reviewVersion: { type: Number, default: 0 },
    statusHistory: {
      type: [
        new Schema(
          { status: { type: String, required: true }, at: { type: Date, required: true } },
          { _id: false },
        ),
      ],
      default: [],
    },
    audit: {
      type: [
        new Schema(
          { event: String, at: Date, actorId: Schema.Types.ObjectId, note: String },
          { _id: false },
        ),
      ],
      select: false,
    },
    acknowledgmentStatus: { type: String, enum: ['pending', 'sent'], default: 'pending' },
    acknowledgmentSentAt: Date,
    deliveryLeaseUntil: { type: Date, select: false },
  }),
);
AdmissionApplication.schema.index({ retentionReviewAt: 1 });
export const AdmissionChallenge = model(
  'AdmissionChallenge',
  new Schema(
    {
      challengeHash: { type: String, required: true, unique: true },
      browserHash: { type: String, required: true, select: false },
      codeHash: { type: String, required: true, select: false },
      encryptedCode: { type: String, select: false },
      applicationId: { type: Schema.Types.ObjectId, ref: 'AdmissionApplication', select: false },
      expiresAt: { type: Date, required: true },
      attempts: { type: Number, default: 0 },
      consumedAt: Date,
      deliveryStatus: {
        type: String,
        enum: ['pending', 'sent', 'not-applicable'],
        default: 'pending',
      },
      deliveryLeaseUntil: { type: Date, select: false },
    },
    { timestamps: true, strict: 'throw' },
  ),
);
AdmissionChallenge.schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const AdmissionTrackingSession = model(
  'AdmissionTrackingSession',
  new Schema(
    {
      tokenHash: { type: String, required: true, unique: true },
      applicationId: { type: Schema.Types.ObjectId, ref: 'AdmissionApplication', required: true },
      expiresAt: { type: Date, required: true },
    },
    { timestamps: true, strict: 'throw' },
  ),
);
AdmissionTrackingSession.schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const SiteSetting = model(
  'SiteSetting',
  new Schema(
    {
      key: { type: String, unique: true, required: true },
      value: { type: Schema.Types.Mixed, required: true },
      needsVerification: { type: Boolean, default: true },
      approvedAt: Date,
      approvedBy: { type: Schema.Types.ObjectId, ref: 'EditorialUser' },
      editorialState: {
        type: String,
        enum: ['draft', 'review', 'published', 'archived'],
        default: 'draft',
      },
      sourceReference: { type: String, maxlength: 1000 },
      expiresAt: Date,
      updatedBy: Schema.Types.ObjectId,
      history: {
        type: [
          new Schema(
            {
              version: Number,
              at: Date,
              actorId: Schema.Types.ObjectId,
              action: String,
              value: Schema.Types.Mixed,
              sourceReference: String,
            },
            { _id: false },
          ),
        ],
        default: [],
        select: false,
      },
    },
    { timestamps: true, strict: 'throw', optimisticConcurrency: true },
  ),
);
export const EditorialUser = model(
  'EditorialUser',
  new Schema(
    {
      email: { type: String, required: true, unique: true, lowercase: true },
      displayName: { type: String, required: true },
      passwordHash: { type: String, required: true, select: false },
      credentialVersion: { type: Number, default: 0, min: 0 },
      role: {
        type: String,
        enum: ['Admin', 'Editor', 'WebsiteAdmin', 'WebsiteEditor'],
        required: true,
      },
      enabled: { type: Boolean, default: true },
      recruitmentAccess: { type: Boolean, default: false },
      supportAccess: { type: Boolean, default: false },
      inquiryAccess: { type: Boolean, default: false },
      mfaSecret: { type: String, select: false },
      mfaEnabled: { type: Boolean, default: false },
      recoveryCodes: { type: [String], select: false, default: [] },
      lastMfaStep: { type: Number, default: 0 },
      lastStepUpAt: Date,
      mustChangePassword: { type: Boolean, default: false },
    },
    { timestamps: true, strict: 'throw' },
  ),
);
export const EditorialSession = model(
  'EditorialSession',
  new Schema(
    {
      tokenHash: { type: String, required: true, unique: true },
      userId: { type: Schema.Types.ObjectId, ref: 'EditorialUser', required: true },
      credentialVersion: { type: Number, default: 0, min: 0 },
      needsMfa: { type: Boolean, default: false },
      mfaVerifiedAt: Date,
      expiresAt: { type: Date, required: true },
    },
    { timestamps: true },
  ),
);
EditorialSession.schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const RateBucket = model(
  'RateBucket',
  new Schema({
    key: { type: String, required: true, unique: true },
    hits: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  }),
);
RateBucket.schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const AssetRecord = model(
  'AssetRecord',
  new Schema(
    {
      sourceUrl: { type: String, required: true },
      filename: String,
      sha256: { type: String },
      width: Number,
      height: Number,
      retrievedAt: Date,
      rightsStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
      consentRequired: { type: Boolean, default: true },
      consentApproved: { type: Boolean, default: false },
      approvedBy: { type: Schema.Types.ObjectId, ref: 'EditorialUser' },
      alt: String,
      mediaKind: { type: String, enum: ['image', 'video', 'captions'], default: 'image' },
      mimeType: String,
      credit: { type: String, maxlength: 300 },
      attributionRequired: { type: Boolean, default: false },
      hasAudio: { type: Boolean, default: true },
      blurDataURL: { type: String, maxlength: 4096 },
    },
    { timestamps: true, strict: 'throw' },
  ),
);
AssetRecord.schema.index({ sha256: 1 }, { unique: true, sparse: true });
export const allModels = {
  EditorialAudit,
  WebsiteRecord,
  SupportSession,
  JobApplication,
  PrivateAccessAudit,
  NewsArticle,
  NewsCategory,
  Notice,
  GalleryAlbum,
  GalleryItem,
  Program,
  FacultyProfile,
  Vacancy,
  ContactInquiry,
  SupportTicket,
  AdmissionApplication,
  AdmissionChallenge,
  AdmissionTrackingSession,
  SiteSetting,
  EditorialUser,
  AssetRecord,
  EditorialSession,
  RateBucket,
};
