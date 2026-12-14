import { Schema, model, type InferSchemaType } from 'mongoose';
import { applyJsonTransform } from './plugins';

const roleSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    description: { type: String },
    permissions: { type: [String], default: [] },
  },
  { timestamps: true },
);

applyJsonTransform(roleSchema);

export type Role = InferSchemaType<typeof roleSchema>;
export const RoleModel = model<Role>('Role', roleSchema);
