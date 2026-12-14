import { Schema, model, type InferSchemaType } from 'mongoose';
import {
  ALERT_SEVERITIES,
  INSTALLATION_TYPES,
  PRIORITIES,
  SENSOR_TYPES,
  type AlertSeverity,
  type InstallationType,
  type Priority,
  type SensorType,
} from '../constants';
import { applyJsonTransform } from './plugins';

const FAULT_OPERATORS = ['GT', 'GTE', 'LT', 'LTE', 'EQ', 'NE'] as const;

const faultRuleSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    installationType: { type: String, enum: [...INSTALLATION_TYPES], required: true },
    sensorType: { type: String, enum: [...SENSOR_TYPES], required: true },
    operator: { type: String, enum: [...FAULT_OPERATORS], default: 'GT' },
    thresholdOverride: { type: Number, default: null },
    durationSeconds: { type: Number, default: 0, min: 0 },
    severity: { type: String, enum: [...ALERT_SEVERITIES], default: 'WARNING' },
    enabled: { type: Boolean, default: true },
    autoMaintenance: { type: Boolean, default: false },
    maintenancePriority: { type: String, enum: [...PRIORITIES], default: 'HIGH' },
    description: { type: String },
  },
  { timestamps: true },
);

applyJsonTransform(faultRuleSchema);

export type FaultRule = InferSchemaType<typeof faultRuleSchema> & {
  installationType: InstallationType;
  sensorType: SensorType;
  severity: AlertSeverity;
  maintenancePriority: Priority;
};
export const FaultRuleModel = model<FaultRule>('FaultRule', faultRuleSchema);
