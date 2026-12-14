import { Schema, model, type InferSchemaType } from 'mongoose';
import { applyJsonTransform } from './plugins';

const systemSettingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: Schema.Types.Mixed },
    description: { type: String },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

applyJsonTransform(systemSettingSchema);

export type SystemSetting = InferSchemaType<typeof systemSettingSchema>;
export const SystemSettingModel = model<SystemSetting>('SystemSetting', systemSettingSchema);
