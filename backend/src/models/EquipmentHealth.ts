import { Schema, model, type InferSchemaType } from 'mongoose';
import { HEALTH_CATEGORIES, type HealthCategory } from '../constants';
import { applyJsonTransform } from './plugins';

const factorSchema = new Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    score: { type: Number, required: true, min: 0, max: 100 },
    weight: { type: Number, required: true, min: 0, max: 1 },
    detail: { type: String },
  },
  { _id: false },
);

const equipmentHealthSchema = new Schema(
  {
    installation: { type: Schema.Types.ObjectId, ref: 'Installation', required: true, index: true },
    score: { type: Number, required: true, min: 0, max: 100 },
    category: { type: String, enum: [...HEALTH_CATEGORIES], required: true },
    factors: { type: [factorSchema], default: [] },
    summary: { type: String },
    suggestedActions: { type: [String], default: [] },
    calculatedAt: { type: Date, default: Date.now, index: true },
    source: { type: String, enum: ['AUTO', 'MANUAL'], default: 'AUTO' },
  },
  { timestamps: false },
);

equipmentHealthSchema.index({ installation: 1, calculatedAt: -1 });

applyJsonTransform(equipmentHealthSchema);

export type EquipmentHealth = InferSchemaType<typeof equipmentHealthSchema> & { category: HealthCategory };
export const EquipmentHealthModel = model<EquipmentHealth>('EquipmentHealth', equipmentHealthSchema);
