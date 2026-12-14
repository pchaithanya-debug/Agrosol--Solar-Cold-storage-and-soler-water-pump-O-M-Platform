import { Schema, model, type InferSchemaType } from 'mongoose';
import { SERVICE_BASIS, type ServiceBasis } from '../constants';
import { applyJsonTransform } from './plugins';

const serviceScheduleSchema = new Schema(
  {
    installation: { type: Schema.Types.ObjectId, ref: 'Installation', required: true, index: true },
    name: { type: String, required: true },
    basis: { type: String, enum: [...SERVICE_BASIS], required: true },
    intervalDays: { type: Number, min: 0 },
    intervalHours: { type: Number, min: 0 },
    lastServicedAt: { type: Date },
    lastServiceHours: { type: Number, default: 0 },
    nextDueDate: { type: Date },
    nextDueHours: { type: Number },
    active: { type: Boolean, default: true },
    autoCreateRequest: { type: Boolean, default: true },
  },
  { timestamps: true },
);

applyJsonTransform(serviceScheduleSchema);

export type ServiceSchedule = InferSchemaType<typeof serviceScheduleSchema> & { basis: ServiceBasis };
export const ServiceScheduleModel = model<ServiceSchedule>('ServiceSchedule', serviceScheduleSchema);
