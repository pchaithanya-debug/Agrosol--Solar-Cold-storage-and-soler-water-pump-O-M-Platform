import { Schema, model, type InferSchemaType } from 'mongoose';
import { applyJsonTransform } from './plugins';

const technicianAssignmentSchema = new Schema(
  {
    request: { type: Schema.Types.ObjectId, ref: 'MaintenanceRequest', required: true, index: true },
    technician: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    assignedAt: { type: Date, default: Date.now },
    notes: { type: String },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

applyJsonTransform(technicianAssignmentSchema);

export type TechnicianAssignment = InferSchemaType<typeof technicianAssignmentSchema>;
export const TechnicianAssignmentModel = model<TechnicianAssignment>('TechnicianAssignment', technicianAssignmentSchema);
