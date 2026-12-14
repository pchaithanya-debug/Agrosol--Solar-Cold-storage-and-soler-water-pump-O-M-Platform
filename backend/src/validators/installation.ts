import { z } from 'zod';
import { INSTALLATION_TYPES, OPERATIONAL_STATUSES, SIMULATION_SCENARIOS } from '../constants';
import { objectId, optionalDate, paginationQuery } from './common';

const locationSchema = z.object({
  village: z.string().trim().max(100).optional(),
  district: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
});

const warrantySchema = z.object({
  startDate: optionalDate,
  endDate: optionalDate,
  provider: z.string().trim().max(120).optional(),
});

const coldStorageSchema = z.object({
  capacityTonnes: z.coerce.number().min(0).max(100000).optional(),
  product: z.string().trim().max(120).optional(),
  minTemperature: z.coerce.number().min(-50).max(50).optional(),
  maxTemperature: z.coerce.number().min(-50).max(50).optional(),
  minHumidity: z.coerce.number().min(0).max(100).optional(),
  maxHumidity: z.coerce.number().min(0).max(100).optional(),
  coolingUnitModel: z.string().trim().max(120).optional(),
});

const waterPumpSchema = z.object({
  pumpModel: z.string().trim().max(120).optional(),
  ratedFlowLpm: z.coerce.number().min(0).max(100000).optional(),
  headMeters: z.coerce.number().min(0).max(10000).optional(),
  motorRatedKw: z.coerce.number().min(0).max(10000).optional(),
  serviceIntervalHours: z.coerce.number().min(0).max(100000).optional(),
});

const thresholdsSchema = z.object({
  minTemperature: z.coerce.number().optional(),
  maxTemperature: z.coerce.number().optional(),
  maxTemperatureRisePerMin: z.coerce.number().min(0).optional(),
  minHumidity: z.coerce.number().min(0).max(100).optional(),
  maxHumidity: z.coerce.number().min(0).max(100).optional(),
  minBattery: z.coerce.number().min(0).max(100).optional(),
  minFlowLpm: z.coerce.number().min(0).optional(),
  maxMotorTempC: z.coerce.number().min(0).optional(),
  maxDoorOpenSeconds: z.coerce.number().min(0).optional(),
  maxContinuousRunHours: z.coerce.number().min(0).optional(),
  maxSensorSilenceSeconds: z.coerce.number().min(30).optional(),
});

export const createInstallationSchema = z.object({
  name: z.string().trim().min(2).max(150),
  type: z.enum(INSTALLATION_TYPES),
  owner: objectId.optional(),
  farmer: objectId.optional(),
  location: locationSchema,
  installedAt: optionalDate,
  manufacturer: z.string().trim().max(120).optional(),
  capacityKwp: z.coerce.number().min(0).max(10000).optional(),
  warranty: warrantySchema.optional(),
  coldStorage: coldStorageSchema.optional(),
  waterPump: waterPumpSchema.optional(),
  thresholds: thresholdsSchema.optional(),
  notes: z.string().max(2000).optional(),
});

export const updateInstallationSchema = createInstallationSchema.partial().extend({
  operationalStatus: z.enum(OPERATIONAL_STATUSES).optional(),
  active: z.boolean().optional(),
  simulationEnabled: z.boolean().optional(),
  simulationScenario: z.enum(SIMULATION_SCENARIOS).optional(),
});

export const listInstallationsQuery = paginationQuery.extend({
  type: z.enum(INSTALLATION_TYPES).optional(),
  status: z.enum(OPERATIONAL_STATUSES).optional(),
  district: z.string().trim().optional(),
  state: z.string().trim().optional(),
  owner: objectId.optional(),
  farmer: objectId.optional(),
  active: z.enum(['true', 'false']).optional(),
});

export const readingsQuery = z.object({
  sensorType: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  limit: z.coerce.number().int().positive().max(5000).optional(),
  bucket: z.enum(['raw', 'hour', 'day']).optional(),
});

export const assignUsersSchema = z.object({
  owner: objectId.optional(),
  farmer: objectId.optional(),
});

export const simulationControlSchema = z.object({
  scenario: z.enum(SIMULATION_SCENARIOS).optional(),
  installationId: objectId.optional(),
  note: z.string().trim().max(280).optional(),
});
