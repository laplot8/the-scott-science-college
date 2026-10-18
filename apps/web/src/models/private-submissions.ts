import 'server-only';
import mongoose, { Schema, type InferSchemaType } from 'mongoose';
export const privateAttachmentSchema = new Schema(
  {
    bytes: { type: Buffer, required: true },
    mime: { type: String, required: true },
    sha256: { type: String, required: true },
    scan: { type: String, required: true },
  },
  { _id: false },
);
const schema = new Schema(
  {
    reference: { type: String, required: true, unique: true },
    idempotencyKey: { type: String, required: true, unique: true, select: false },
    payloadHash: { type: String, required: true, select: false },
    vacancyId: { type: Schema.Types.ObjectId, required: true },
    vacancyTitle: { type: String, required: true },
    name: { type: String, required: true, select: false },
    email: { type: String, required: true, select: false },
    phone: { type: String, required: true, select: false },
    summary: { type: String, required: true, select: false },
    message: { type: String, select: false },
    consent: { type: Boolean, required: true },
    consentAt: { type: Date, required: true },
    resume: { type: privateAttachmentSchema, required: true, select: false },
    acknowledgmentStatus: { type: String, enum: ['pending', 'sent'], default: 'pending' },
    deliveryLeaseUntil: { type: Date, select: false },
  },
  { timestamps: true, strict: 'throw' },
);
schema.index({ createdAt: -1, _id: -1 });
const jobModel = () =>
  mongoose.model<InferSchemaType<typeof schema>>('JobApplication', schema, undefined, {
    overwriteModels: false,
  });
export const JobApplication =
  (mongoose.models.JobApplication as ReturnType<typeof jobModel> | undefined) ?? jobModel();
const auditSchema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId, required: true },
    reference: { type: String, required: true },
    action: { type: String, required: true },
  },
  { timestamps: true, strict: 'throw' },
);
const auditModel = () =>
  mongoose.model<InferSchemaType<typeof auditSchema>>(
    'PrivateAccessAudit',
    auditSchema,
    undefined,
    { overwriteModels: false },
  );
export const PrivateAccessAudit =
  (mongoose.models.PrivateAccessAudit as ReturnType<typeof auditModel> | undefined) ?? auditModel();
const sessionSchema = new Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    ticketId: { type: Schema.Types.ObjectId, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, strict: 'throw' },
);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
const sessionModel = () =>
  mongoose.model<InferSchemaType<typeof sessionSchema>>(
    'SupportSession',
    sessionSchema,
    undefined,
    { overwriteModels: false },
  );
export const SupportSession =
  (mongoose.models.SupportSession as ReturnType<typeof sessionModel> | undefined) ?? sessionModel();
