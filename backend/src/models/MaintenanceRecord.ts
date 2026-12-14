import { Schema, model, type InferSchemaType } from 'mongoose';
import { applyJsonTransform } from './plugins';

const activitySchema = new Schema(
  {
    description: { type: String, required: true },
    performedAt: { type: Date, default: Date.now },
    by: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: false },
);

const componentSchema = new Schema(
  {
    name: { type: String, required: true },
    quantity: { type: Number, default: 1, min: 0 },
    unitCostPaise: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const expenseSchema = new Schema(
  {
    label: { type: String, required: true },
    amountPaise: { type: Number, required: true, min: 0 },
    note: { type: String },
  },
  { _id: false },
);

const maintenanceRecordSchema = new Schema(
  {
    request: { type: Schema.Types.ObjectId, ref: 'MaintenanceRequest', required: true, unique: true, index: true },
    installation: { type: Schema.Types.ObjectId, ref: 'Installation', required: true, index: true },
    technician: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    startedAt: { type: Date },
    completedAt: { type: Date },
    activities: { type: [activitySchema], default: [] },
    componentsReplaced: { type: [componentSchema], default: [] },
    expenses: { type: [expenseSchema], default: [] },
    labourCostPaise: { type: Number, default: 0, min: 0 },
    totalCostPaise: { type: Number, default: 0, min: 0 },
    diagnosis: { type: String },
    notes: { type: String },
  },
  { timestamps: true },
);

applyJsonTransform(maintenanceRecordSchema);

export type MaintenanceRecord = InferSchemaType<typeof maintenanceRecordSchema>;
export const MaintenanceRecordModel = model<MaintenanceRecord>('MaintenanceRecord', maintenanceRecordSchema);
