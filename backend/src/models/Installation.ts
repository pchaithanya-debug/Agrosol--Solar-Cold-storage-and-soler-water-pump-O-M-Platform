import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import {
  INSTALLATION_TYPES,
  OPERATIONAL_STATUSES,
  SIMULATION_SCENARIOS,
  type InstallationType,
  type OperationalStatus,
  type SimulationScenario,
} from '../constants';
import { applyJsonTransform } from './plugins';

const locationSchema = new Schema(
  {
    village: { type: String, trim: true },
    district: { type: String, trim: true, index: true },
    state: { type: String, trim: true, index: true },
    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 },
  },
  { _id: false },
);

const warrantySchema = new Schema(
  {
    startDate: { type: Date },
    endDate: { type: Date },
    provider: { type: String, trim: true },
  },
  { _id: false },
);

const coldStorageSchema = new Schema(
  {
    capacityTonnes: { type: Number, min: 0 },
    product: { type: String, trim: true },
    minTemperature: { type: Number },
    maxTemperature: { type: Number },
    minHumidity: { type: Number },
    maxHumidity: { type: Number },
    coolingUnitModel: { type: String, trim: true },
  },
  { _id: false },
);

const waterPumpSchema = new Schema(
  {
    pumpModel: { type: String, trim: true },
    ratedFlowLpm: { type: Number, min: 0 },
    headMeters: { type: Number, min: 0 },
    motorRatedKw: { type: Number, min: 0 },
    totalOperatingHours: { type: Number, default: 0, min: 0 },
    totalWaterPumpedLitres: { type: Number, default: 0, min: 0 },
    serviceIntervalHours: { type: Number, default: 500, min: 0 },
  },
  { _id: false },
);

const thresholdsSchema = new Schema(
  {
    minTemperature: { type: Number, default: 0 },
    maxTemperature: { type: Number, default: 0 },
    maxTemperatureRisePerMin: { type: Number, default: 0 },
    minHumidity: { type: Number, default: 0 },
    maxHumidity: { type: Number, default: 0 },
    minBattery: { type: Number, default: 20 },
    minFlowLpm: { type: Number, default: 0 },
    maxMotorTempC: { type: Number, default: 85 },
    maxDoorOpenSeconds: { type: Number, default: 0 },
    maxContinuousRunHours: { type: Number, default: 10 },
    maxSensorSilenceSeconds: { type: Number, default: 120 },
  },
  { _id: false },
);

const simulationSchema = new Schema(
  {
    enabled: { type: Boolean, default: true },
    scenario: { type: String, enum: [...SIMULATION_SCENARIOS], default: 'NORMAL' },
    intervalMs: { type: Number, default: 15000, min: 3000 },
    seed: { type: Number, default: 1 },
  },
  { _id: false },
);

const installationSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: [...INSTALLATION_TYPES], required: true, index: true },
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    farmer: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    location: { type: locationSchema, required: true },
    installedAt: { type: Date, default: Date.now },
    manufacturer: { type: String, trim: true },
    capacityKwp: { type: Number, min: 0 },
    operationalStatus: { type: String, enum: [...OPERATIONAL_STATUSES], default: 'OPERATIONAL', index: true },
    active: { type: Boolean, default: true, index: true },
    warranty: { type: warrantySchema, default: () => ({}) },
    coldStorage: { type: coldStorageSchema },
    waterPump: { type: waterPumpSchema },
    thresholds: { type: thresholdsSchema, default: () => ({}) },
    simulation: { type: simulationSchema, default: () => ({}) },
    notes: { type: String },
    lastEvaluatedAt: { type: Date },
    lastHealthScore: { type: Number },
  },
  { timestamps: true },
);

installationSchema.index({ type: 1, operationalStatus: 1 });
installationSchema.index({ owner: 1, active: 1 });
installationSchema.index({ farmer: 1, active: 1 });
installationSchema.index({ name: 'text', code: 'text', 'location.village': 'text', 'location.district': 'text' });

applyJsonTransform(installationSchema);

export type Installation = InferSchemaType<typeof installationSchema> & {
  type: InstallationType;
  operationalStatus: OperationalStatus;
  simulation: { enabled: boolean; scenario: SimulationScenario; intervalMs: number; seed: number };
};
export type InstallationDoc = HydratedDocument<Installation>;
export const InstallationModel = model<Installation>('Installation', installationSchema);
