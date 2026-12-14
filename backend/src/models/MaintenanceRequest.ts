import { Schema, model, type InferSchemaType } from 'mongoose';
import {
  MAINTENANCE_SOURCES,
  MAINTENANCE_STATUSES,
  PRIORITIES,
  type MaintenanceSource,
  type MaintenanceStatus,
  type Priority,
} from '../constants';
import { applyJsonTransform } from './plugins';

const timelineSchema = new Schema(
  {
    status: { type: String, enum: [...MAINTENANCE_STATUSES], required: true },
    at: { type: Date, default: Date.now },
    by: { type: Schema.Types.ObjectId, ref: 'User' },
    note: { type: String },
  },
  { _id: false },
);

const maintenanceRequestSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    installation: { type: Schema.Types.ObjectId, ref: 'Installation', required: true, index: true },
    raisedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    source: { type: String, enum: [...MAINTENANCE_SOURCES], default: 'MANUAL' },
    title: { type: String, required: true },
    description: { type: String },
    priority: { type: String, enum: [...PRIORITIES], default: 'MEDIUM', index: true },
    status: { type: String, enum: [...MAINTENANCE_STATUSES], default: 'OPEN', index: true },
    dueDate: { type: Date },
    assignedTechnician: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    assignedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    assignedAt: { type: Date },
    alert: { type: Schema.Types.ObjectId, ref: 'Alert' },
    schedule: { type: Schema.Types.ObjectId, ref: 'ServiceSchedule' },
    diagnosis: { type: String },
    resolutionNotes: { type: String },
    cancelReason: { type: String },
    cancelledBy: { type: Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: { type: Date },
    closedAt: { type: Date },
    timeline: { type: [timelineSchema], default: [] },
    totalCostPaise: { type: Number, default: 0 },
  },
  { timestamps: true },
);

maintenanceRequestSchema.index({ installation: 1, status: 1 });
maintenanceRequestSchema.index({ assignedTechnician: 1, status: 1 });
maintenanceRequestSchema.index({ dueDate: 1 });

applyJsonTransform(maintenanceRequestSchema);

export type MaintenanceRequest = InferSchemaType<typeof maintenanceRequestSchema> & {
  status: MaintenanceStatus;
  priority: Priority;
  source: MaintenanceSource;
};
export const MaintenanceRequestModel = model<MaintenanceRequest>('MaintenanceRequest', maintenanceRequestSchema);
