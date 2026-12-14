import { Schema, model, type InferSchemaType } from 'mongoose';
import { SENSOR_TYPES, READING_SOURCES, type SensorType } from '../constants';
import { applyJsonTransform } from './plugins';

const sensorReadingSchema = new Schema(
  {
    installation: { type: Schema.Types.ObjectId, ref: 'Installation', required: true },
    sensor: { type: Schema.Types.ObjectId, ref: 'Sensor' },
    sensorType: { type: String, enum: [...SENSOR_TYPES], required: true },
    value: { type: Number, required: true },
    unit: { type: String, default: '' },
    source: { type: String, enum: [...READING_SOURCES], default: 'SIMULATED' },
    recordedAt: { type: Date, required: true, default: Date.now },
    simulated: { type: Boolean, default: true },
    scenario: { type: String },
    meta: { type: Schema.Types.Mixed },
  },
  { timestamps: false },
);

sensorReadingSchema.index({ installation: 1, recordedAt: -1 });
sensorReadingSchema.index({ installation: 1, sensorType: 1, recordedAt: -1 });
sensorReadingSchema.index({ recordedAt: -1 });

applyJsonTransform(sensorReadingSchema);

export type SensorReading = InferSchemaType<typeof sensorReadingSchema> & { sensorType: SensorType };
export const SensorReadingModel = model<SensorReading>('SensorReading', sensorReadingSchema);
