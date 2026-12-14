import { Schema, model, type InferSchemaType } from 'mongoose';
import { SENSOR_TYPES, SENSOR_STATUSES, type SensorType, type SensorStatus } from '../constants';
import { applyJsonTransform } from './plugins';

const sensorSchema = new Schema(
  {
    installation: { type: Schema.Types.ObjectId, ref: 'Installation', required: true, index: true },
    type: { type: String, enum: [...SENSOR_TYPES], required: true, index: true },
    code: { type: String, required: true, unique: true },
    unit: { type: String, default: '' },
    status: { type: String, enum: [...SENSOR_STATUSES], default: 'ONLINE' },
    lastValue: { type: Number },
    lastSeenAt: { type: Date },
    source: { type: String, enum: ['SIMULATED', 'HARDWARE'], default: 'SIMULATED' },
  },
  { timestamps: true },
);

sensorSchema.index({ installation: 1, type: 1 }, { unique: true });

applyJsonTransform(sensorSchema);

export type Sensor = InferSchemaType<typeof sensorSchema> & { type: SensorType; status: SensorStatus };
export const SensorModel = model<Sensor>('Sensor', sensorSchema);
