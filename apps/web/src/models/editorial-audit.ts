import 'server-only';
import mongoose, { Schema, type InferSchemaType } from 'mongoose';
const schema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId, required: true },
    path: { type: String, required: true, maxlength: 300 },
    method: { type: String, enum: ['POST', 'PATCH', 'DELETE', 'PUT'], required: true },
    outcome: { type: String, enum: ['attempted', 'completed', 'failed'], default: 'attempted' },
    resourceId: { type: String, maxlength: 24 },
    status: Number,
  },
  { timestamps: true, strict: 'throw' },
);
schema.index({ createdAt: -1, _id: -1 });
const compile = () =>
  mongoose.model<InferSchemaType<typeof schema>>('EditorialAudit', schema, undefined, {
    overwriteModels: false,
  });
export const EditorialAudit =
  (mongoose.models.EditorialAudit as ReturnType<typeof compile> | undefined) ?? compile();
