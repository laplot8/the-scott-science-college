import 'server-only';
import mongoose, { Schema, type InferSchemaType } from 'mongoose';
const schema = new Schema(
  {
    kind: { type: String, enum: ['faqs', 'privacy', 'terms', 'notices'], required: true },
    slug: { type: String, required: true },
    content: { type: Schema.Types.Mixed, required: true },
    state: {
      type: String,
      enum: ['draft', 'review', 'published', 'archived'],
      default: 'draft',
      required: true,
    },
    needsVerification: { type: Boolean, default: true },
    approvedBy: Schema.Types.ObjectId,
    approvedAt: Date,
    version: { type: Number, default: 0, required: true },
    updatedBy: { type: Schema.Types.ObjectId, required: true },
    history: {
      type: [
        new Schema(
          {
            version: Number,
            action: String,
            actorId: Schema.Types.ObjectId,
            at: Date,
            content: Schema.Types.Mixed,
            state: String,
          },
          { _id: false },
        ),
      ],
      default: [],
      select: false,
    },
  },
  { timestamps: true, strict: 'throw' },
);
schema.index({ kind: 1, slug: 1 }, { unique: true });
schema.index({ kind: 1, state: 1, updatedAt: -1 });
const compile = () =>
  mongoose.model<InferSchemaType<typeof schema>>('WebsiteRecord', schema, undefined, {
    overwriteModels: false,
  });
export const WebsiteRecord =
  (mongoose.models.WebsiteRecord as ReturnType<typeof compile> | undefined) ?? compile();
