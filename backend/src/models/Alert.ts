import { Schema, model, type InferSchemaType } from 'mongoose';
import { ALERT_SEVERITIES, ALERT_STATUSES, SENSOR_TYPES, type AlertSeverity, type AlertStatus, type SensorType } from '../constants';
import { applyJsonTransform } from './plugins';

const alertSchema = new Schema(
  {
    installation: { type: Schema.Types.ObjectId, ref: 'Installation', required: true, index: true },
    ruleKey: { type: String, required: true, index: true },
    severity: { type: String, enum: [...ALERT_SEVERITIES], required: true, index: true },
    status: { type: String, enum: [...ALERT_STATUSES], default: 'OPEN', index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    sensorType: { type: String, enum: [...SENSOR_TYPES] },
    value: { type: Number },
    threshold: { type: Number },
    firstSeenAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
    acknowledgedAt: { type: Date },
    acknowledgedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: { type: Date },
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    maintenanceRequest: { type: Schema.Types.ObjectId, ref: 'MaintenanceRequest' },
    occurrenceCount: { type: Number, default: 1 },
    meta: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);

alertSchema.index({ installation: 1, ruleKey: 1, status: 1 });
alertSchema.index({ status: 1, severity: 1 });
alertSchema.index({ firstSeenAt: -1 });

applyJsonTransform(alertSchema);

export type Alert = InferSchemaType<typeof alertSchema> & {
  severity: AlertSeverity;
  status: AlertStatus;
  sensorType?: SensorType;
};
export const AlertModel = model<Alert>('Alert', alertSchema);
