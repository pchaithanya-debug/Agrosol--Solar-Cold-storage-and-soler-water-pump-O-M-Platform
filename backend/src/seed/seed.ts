/**
 * Sunphora database seed.
 *
 * Usage:
 *   npm run seed          # replaces demo data (safe merge-by-delete for demo collections)
 *   npm run seed:fresh    # drops the whole database first
 *
 * All telemetry is clearly marked as simulated. Never run --fresh against production.
 */
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/db';
import { env } from '../config/env';
import {
  DEFAULT_THRESHOLDS,
  SENSOR_UNITS,
  SENSORS_BY_TYPE,
  healthCategory,
  type InstallationType,
  type SensorType,
  type UserRole,
} from '../constants';
import { UserModel } from '../models/User';
import { InstallationModel } from '../models/Installation';
import { SensorModel } from '../models/Sensor';
import { SensorReadingModel } from '../models/SensorReading';
import { FaultRuleModel } from '../models/FaultRule';
import { FinancingPlanModel } from '../models/FinancingPlan';
import { LoanApplicationModel } from '../models/LoanApplication';
import { RepaymentScheduleModel } from '../models/RepaymentSchedule';
import { PaymentModel } from '../models/Payment';
import { SubsidyModel } from '../models/Subsidy';
import { AlertModel } from '../models/Alert';
import { MaintenanceRequestModel } from '../models/MaintenanceRequest';
import { MaintenanceRecordModel } from '../models/MaintenanceRecord';
import { TechnicianAssignmentModel } from '../models/TechnicianAssignment';
import { ServiceScheduleModel } from '../models/ServiceSchedule';
import { EquipmentHealthModel } from '../models/EquipmentHealth';
import { SimulationScenarioModel } from '../models/SimulationScenario';
import { SystemSettingModel } from '../models/SystemSetting';
import { auditService } from '../services/auditService';
import { notificationService } from '../services/notificationService';
import { financeService } from '../services/financeService';
import { DEFAULT_SETTINGS } from '../services/settingsService';
import { makeCode } from '../utils/ids';

const DEMO_PASSWORD = 'Sunphora@2026';

interface SeedUser {
  key: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  address?: { village?: string; district?: string; state?: string };
}

const USERS: SeedUser[] = [
  { key: 'admin', name: 'Aarav Sharma', email: 'admin@sunphora.test', role: 'SUPER_ADMIN', phone: '+91 98200 10001', address: { village: 'Kothrud', district: 'Pune', state: 'Maharashtra' } },
  { key: 'finance', name: 'Meera Iyer', email: 'finance@sunphora.test', role: 'FINANCE', phone: '+91 98200 10002', address: { village: 'Shivajinagar', district: 'Pune', state: 'Maharashtra' } },
  { key: 'owner1', name: 'Ramesh Patil', email: 'owner@sunphora.test', role: 'OWNER', phone: '+91 98220 20001', address: { village: 'Baramati', district: 'Pune', state: 'Maharashtra' } },
  { key: 'owner2', name: 'Sunita Devi', email: 'owner2@sunphora.test', role: 'OWNER', phone: '+91 98760 20002', address: { village: 'Karnal', district: 'Karnal', state: 'Haryana' } },
  { key: 'farmer1', name: 'Arjun Kale', email: 'farmer@sunphora.test', role: 'FARMER', phone: '+91 98900 30001', address: { village: 'Indapur', district: 'Pune', state: 'Maharashtra' } },
  { key: 'farmer2', name: 'Lakshmi Reddy', email: 'farmer2@sunphora.test', role: 'FARMER', phone: '+91 98910 30002', address: { village: 'Kurnool', district: 'Kurnool', state: 'Andhra Pradesh' } },
  { key: 'farmer3', name: 'Gurpreet Singh', email: 'farmer3@sunphora.test', role: 'FARMER', phone: '+91 98880 30003', address: { village: 'Abohar', district: 'Fazilka', state: 'Punjab' } },
  { key: 'tech1', name: 'Vikram Jadhav', email: 'tech@sunphora.test', role: 'TECHNICIAN', phone: '+91 97650 40001', address: { village: 'Hadapsar', district: 'Pune', state: 'Maharashtra' } },
  { key: 'tech2', name: 'Anita Verma', email: 'tech2@sunphora.test', role: 'TECHNICIAN', phone: '+91 98110 40002', address: { village: 'Panipat', district: 'Panipat', state: 'Haryana' } },
  { key: 'tech3', name: 'Suresh Nair', email: 'tech3@sunphora.test', role: 'TECHNICIAN', phone: '+91 98450 40003', address: { village: 'Thrissur', district: 'Thrissur', state: 'Kerala' } },
];

interface InstallationSeed {
  key: string;
  name: string;
  type: InstallationType;
  owner: string;
  farmer: string;
  village: string;
  district: string;
  state: string;
  latitude: number;
  longitude: number;
  capacityKwp: number;
  manufacturer: string;
  installedMonthsAgo: number;
  coldStorage?: { capacityTonnes: number; product: string; minTemperature: number; maxTemperature: number; minHumidity: number; maxHumidity: number; coolingUnitModel: string };
  waterPump?: { pumpModel: string; ratedFlowLpm: number; headMeters: number; motorRatedKw: number; serviceIntervalHours: number };
  status?: 'OPERATIONAL' | 'WARNING' | 'CRITICAL';
}

const INSTALLATIONS: InstallationSeed[] = [
  {
    key: 'cs1', name: 'Baramati Onion Cold Storage', type: 'COLD_STORAGE', owner: 'owner1', farmer: 'farmer1',
    village: 'Baramati', district: 'Pune', state: 'Maharashtra', latitude: 18.1516, longitude: 74.5814,
    capacityKwp: 7.5, manufacturer: 'SunEdge Renewables', installedMonthsAgo: 14,
    coldStorage: { capacityTonnes: 18, product: 'Onion', minTemperature: 2, maxTemperature: 8, minHumidity: 55, maxHumidity: 85, coolingUnitModel: 'BlueCold BC-18' },
    status: 'CRITICAL',
  },
  {
    key: 'cs2', name: 'Karnal Potato Cold Chain', type: 'COLD_STORAGE', owner: 'owner2', farmer: 'farmer2',
    village: 'Karnal', district: 'Karnal', state: 'Haryana', latitude: 29.6857, longitude: 76.9905,
    capacityKwp: 9, manufacturer: 'ColdWave Industries', installedMonthsAgo: 9,
    coldStorage: { capacityTonnes: 25, product: 'Potato', minTemperature: 2, maxTemperature: 6, minHumidity: 60, maxHumidity: 88, coolingUnitModel: 'ColdWave C-25' },
    status: 'OPERATIONAL',
  },
  {
    key: 'cs3', name: 'Abohar Kinnow Store', type: 'COLD_STORAGE', owner: 'owner1', farmer: 'farmer3',
    village: 'Abohar', district: 'Fazilka', state: 'Punjab', latitude: 30.1454, longitude: 74.1993,
    capacityKwp: 6, manufacturer: 'SunEdge Renewables', installedMonthsAgo: 6,
    coldStorage: { capacityTonnes: 12, product: 'Kinnow', minTemperature: 3, maxTemperature: 7, minHumidity: 58, maxHumidity: 85, coolingUnitModel: 'FrostLine F-12' },
    status: 'OPERATIONAL',
  },
  {
    key: 'cs4', name: 'Kurnool Tomato Cool Room', type: 'COLD_STORAGE', owner: 'owner2', farmer: 'farmer2',
    village: 'Kurnool', district: 'Kurnool', state: 'Andhra Pradesh', latitude: 15.8281, longitude: 78.0373,
    capacityKwp: 5.5, manufacturer: 'ColdWave Industries', installedMonthsAgo: 4,
    coldStorage: { capacityTonnes: 10, product: 'Tomato', minTemperature: 4, maxTemperature: 9, minHumidity: 60, maxHumidity: 90, coolingUnitModel: 'ColdWave C-10' },
    status: 'OPERATIONAL',
  },
  {
    key: 'wp1', name: 'Indapur Solar Pump Station', type: 'WATER_PUMP', owner: 'owner1', farmer: 'farmer1',
    village: 'Indapur', district: 'Pune', state: 'Maharashtra', latitude: 18.1187, longitude: 75.0244,
    capacityKwp: 5, manufacturer: 'Kirloskar Solar', installedMonthsAgo: 18,
    waterPump: { pumpModel: 'KSB Solar 5HP', ratedFlowLpm: 65, headMeters: 40, motorRatedKw: 3.7, serviceIntervalHours: 500 },
    status: 'WARNING',
  },
  {
    key: 'wp2', name: 'Fazilka Canal Pump', type: 'WATER_PUMP', owner: 'owner1', farmer: 'farmer3',
    village: 'Fazilka', district: 'Fazilka', state: 'Punjab', latitude: 30.4036, longitude: 74.0283,
    capacityKwp: 7.5, manufacturer: 'Shakti Pumps', installedMonthsAgo: 11,
    waterPump: { pumpModel: 'Shakti SP-7.5', ratedFlowLpm: 80, headMeters: 55, motorRatedKw: 5.5, serviceIntervalHours: 600 },
    status: 'OPERATIONAL',
  },
  {
    key: 'wp3', name: 'Kurnool Borewell Pump', type: 'WATER_PUMP', owner: 'owner2', farmer: 'farmer2',
    village: 'Kurnool', district: 'Kurnool', state: 'Andhra Pradesh', latitude: 15.8501, longitude: 78.0101,
    capacityKwp: 4, manufacturer: 'Kirloskar Solar', installedMonthsAgo: 8,
    waterPump: { pumpModel: 'KSB Solar 3HP', ratedFlowLpm: 48, headMeters: 35, motorRatedKw: 2.2, serviceIntervalHours: 450 },
    status: 'OPERATIONAL',
  },
  {
    key: 'wp4', name: 'Thrissur Coconut Grove Pump', type: 'WATER_PUMP', owner: 'owner2', farmer: 'farmer3',
    village: 'Thrissur', district: 'Thrissur', state: 'Kerala', latitude: 10.5276, longitude: 76.2144,
    capacityKwp: 3, manufacturer: 'Shakti Pumps', installedMonthsAgo: 3,
    waterPump: { pumpModel: 'Shakti SP-3', ratedFlowLpm: 40, headMeters: 30, motorRatedKw: 1.8, serviceIntervalHours: 400 },
    status: 'OPERATIONAL',
  },
];

const FAULT_RULES = [
  { key: 'CS_TEMP_HIGH', name: 'Cold storage temperature above maximum', installationType: 'COLD_STORAGE', sensorType: 'TEMPERATURE', operator: 'GT', severity: 'CRITICAL', autoMaintenance: true, maintenancePriority: 'CRITICAL', description: 'Triggers when the chamber exceeds the configured maximum temperature.' },
  { key: 'CS_TEMP_LOW', name: 'Cold storage temperature below minimum', installationType: 'COLD_STORAGE', sensorType: 'TEMPERATURE', operator: 'LT', severity: 'WARNING', autoMaintenance: false, maintenancePriority: 'HIGH', description: 'Triggers when the chamber falls below the configured minimum temperature.' },
  { key: 'CS_RAPID_RISE', name: 'Rapid temperature rise', installationType: 'COLD_STORAGE', sensorType: 'TEMPERATURE', operator: 'GTE', severity: 'CRITICAL', autoMaintenance: true, maintenancePriority: 'CRITICAL', description: 'Triggers when temperature rises faster than the configured rate.' },
  { key: 'CS_DOOR_OPEN', name: 'Door open too long', installationType: 'COLD_STORAGE', sensorType: 'DOOR', operator: 'EQ', severity: 'WARNING', autoMaintenance: false, maintenancePriority: 'MEDIUM', description: 'Triggers when the chamber door stays open beyond the configured duration.' },
  { key: 'CS_COOLING_FAILURE', name: 'Cooling unit failure', installationType: 'COLD_STORAGE', sensorType: 'COOLING', operator: 'EQ', severity: 'CRITICAL', autoMaintenance: true, maintenancePriority: 'CRITICAL', description: 'Triggers when the compressor stops while the door is closed.' },
  { key: 'CS_BATTERY_LOW', name: 'Battery below minimum', installationType: 'COLD_STORAGE', sensorType: 'BATTERY', operator: 'LT', severity: 'WARNING', autoMaintenance: false, maintenancePriority: 'HIGH', description: 'Triggers when battery state of charge falls below the threshold.' },
  { key: 'CS_SENSOR_OFFLINE', name: 'Cold storage sensor offline', installationType: 'COLD_STORAGE', sensorType: 'BATTERY', operator: 'EQ', severity: 'WARNING', autoMaintenance: false, maintenancePriority: 'HIGH', description: 'Triggers when telemetry stops arriving within the silence window.' },
  { key: 'WP_PUMP_FAILURE', name: 'Pump not delivering water', installationType: 'WATER_PUMP', sensorType: 'PUMP_STATUS', operator: 'EQ', severity: 'CRITICAL', autoMaintenance: true, maintenancePriority: 'CRITICAL', description: 'Triggers when the pump should be running but reports off with no flow.' },
  { key: 'WP_LOW_FLOW', name: 'Low water flow', installationType: 'WATER_PUMP', sensorType: 'FLOW', operator: 'LT', severity: 'WARNING', autoMaintenance: false, maintenancePriority: 'HIGH', description: 'Triggers when flow drops below the configured minimum while pumping.' },
  { key: 'WP_MOTOR_OVERHEAT', name: 'Motor overheating', installationType: 'WATER_PUMP', sensorType: 'MOTOR_TEMP', operator: 'GT', severity: 'CRITICAL', autoMaintenance: true, maintenancePriority: 'CRITICAL', description: 'Triggers when the motor exceeds the safe temperature.' },
  { key: 'WP_BATTERY_LOW', name: 'Pump battery low', installationType: 'WATER_PUMP', sensorType: 'BATTERY', operator: 'LT', severity: 'WARNING', autoMaintenance: false, maintenancePriority: 'HIGH', description: 'Triggers when pump battery falls below the threshold.' },
  { key: 'WP_ABNORMAL_RUNTIME', name: 'Abnormal continuous runtime', installationType: 'WATER_PUMP', sensorType: 'PUMP_STATUS', operator: 'GT', severity: 'WARNING', autoMaintenance: true, maintenancePriority: 'MEDIUM', description: 'Triggers when the pump runs longer than the configured continuous limit.' },
  { key: 'WP_SENSOR_OFFLINE', name: 'Pump sensor offline', installationType: 'WATER_PUMP', sensorType: 'BATTERY', operator: 'EQ', severity: 'WARNING', autoMaintenance: false, maintenancePriority: 'HIGH', description: 'Triggers when pump telemetry stops arriving.' },
];

const PLANS = [
  {
    name: 'PM-KUSUM Solar Pump Subsidy',
    description: 'Government-backed financing for solar irrigation pumps with a 30% capital subsidy. Quarterly repayments aligned to harvest cycles.',
    annualInterestRate: 6.5,
    tenureMonths: 60,
    frequency: 'QUARTERLY',
    subsidyPercent: 30,
    minAmountPaise: 5_000_000,
    maxAmountPaise: 50_000_000,
    minDownPaymentPercent: 10,
    processingFeePercent: 0.5,
  },
  {
    name: 'Cold Chain Equipment Loan',
    description: 'Working-capital friendly loan for solar cold storage rooms, including insulation and compressor upgrades.',
    annualInterestRate: 9,
    tenureMonths: 36,
    frequency: 'MONTHLY',
    subsidyPercent: 20,
    minAmountPaise: 10_000_000,
    maxAmountPaise: 100_000_000,
    minDownPaymentPercent: 15,
    processingFeePercent: 1,
  },
  {
    name: 'Micro Irrigation Pump Finance',
    description: 'Short-tenure financing for small and marginal farmers upgrading to solar water pumps.',
    annualInterestRate: 7.5,
    tenureMonths: 24,
    frequency: 'MONTHLY',
    subsidyPercent: 25,
    minAmountPaise: 3_000_000,
    maxAmountPaise: 30_000_000,
    minDownPaymentPercent: 5,
    processingFeePercent: 0,
  },
];

function localHour(date: Date): number {
  return ((date.getUTCHours() * 60 + date.getUTCMinutes() + 330) % 1440) / 60;
}

function daylight(date: Date): number {
  const hour = localHour(date);
  if (hour < 6 || hour > 18.5) return 0;
  return Math.max(0, Math.sin(((hour - 6) / 12.5) * Math.PI));
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

async function seedUsers(): Promise<Record<string, { id: string; name: string; role: UserRole }>> {
  const map: Record<string, { id: string; name: string; role: UserRole }> = {};
  for (const user of USERS) {
    const doc = await UserModel.create({
      name: user.name,
      email: user.email,
      passwordHash: DEMO_PASSWORD,
      role: user.role,
      phone: user.phone,
      address: user.address,
      active: true,
    });
    map[user.key] = { id: String(doc._id), name: doc.name, role: doc.role as UserRole };
  }
  return map;
}

async function seedInstallations(users: Record<string, { id: string }>) {
  const map: Record<string, { id: string; code: string; type: InstallationType; name: string }> = {};
  for (const seed of INSTALLATIONS) {
    const installedAt = new Date(Date.now() - seed.installedMonthsAgo * 30 * 86400000);
    const thresholds = { ...DEFAULT_THRESHOLDS[seed.type] };
    if (seed.type === 'COLD_STORAGE' && seed.coldStorage) {
      thresholds.minTemperature = seed.coldStorage.minTemperature;
      thresholds.maxTemperature = seed.coldStorage.maxTemperature;
      thresholds.minHumidity = seed.coldStorage.minHumidity;
      thresholds.maxHumidity = seed.coldStorage.maxHumidity;
    }
    if (seed.type === 'WATER_PUMP' && seed.waterPump) {
      thresholds.minFlowLpm = Math.round(seed.waterPump.ratedFlowLpm * 0.35);
    }
    const doc = await InstallationModel.create({
      code: makeCode(seed.type === 'COLD_STORAGE' ? 'CS' : 'WP'),
      name: seed.name,
      type: seed.type,
      owner: users[seed.owner].id,
      farmer: users[seed.farmer].id,
      location: { village: seed.village, district: seed.district, state: seed.state, latitude: seed.latitude, longitude: seed.longitude },
      installedAt,
      manufacturer: seed.manufacturer,
      capacityKwp: seed.capacityKwp,
      operationalStatus: seed.status ?? 'OPERATIONAL',
      active: true,
      coldStorage: seed.coldStorage,
      waterPump: seed.waterPump ? { ...seed.waterPump, totalOperatingHours: 0, totalWaterPumpedLitres: 0 } : undefined,
      thresholds,
      simulation: { enabled: true, scenario: 'NORMAL', intervalMs: 15000, seed: 1 },
      lastHealthScore: seed.status === 'CRITICAL' ? 58 : seed.status === 'WARNING' ? 71 : 88,
    });
    const types = SENSORS_BY_TYPE[seed.type];
    await SensorModel.insertMany(
      types.map((type) => ({
        installation: doc._id,
        type,
        code: `${doc.code}-${type}`,
        unit: SENSOR_UNITS[type],
        status: 'ONLINE',
        source: 'SIMULATED',
      })),
    );
    map[seed.key] = { id: String(doc._id), code: doc.code, type: seed.type as InstallationType, name: doc.name };
  }
  return map;
}

async function seedReadings(
  installations: Record<string, { id: string; type: InstallationType; name: string }>,
) {
  const now = new Date();
  const start = new Date(now.getTime() - 30 * 86400000);
  start.setUTCHours(0, 0, 0, 0);

  for (const [key, installation] of Object.entries(installations)) {
    const sensors = await SensorModel.find({ installation: installation.id }).lean();
    const sensorByType = new Map(sensors.map((sensor) => [sensor.type, sensor]));
    const cold = key.startsWith('cs');
    const ratedFlow = cold ? 0 : (INSTALLATIONS.find((i) => i.key === key)?.waterPump?.ratedFlowLpm ?? 50);
    const setpoint = cold ? 5 : 0;
    let battery = 82;
    let energy = 0;
    let water = 0;
    let operatingHours = 0;
    let humidity = 68;
    let motorTemp = 34;
    let lastSample: Record<string, number> = {};
    let batch: Array<Record<string, unknown>> = [];
    let inserted = 0;

    for (let t = start.getTime(); t <= now.getTime(); t += 30 * 60 * 1000) {
      const at = new Date(t);
      const day = daylight(at);
      const cloud = 0.75 + 0.2 * Math.sin(t / 86400000 + 1.2);
      const capacity = INSTALLATIONS.find((i) => i.key === key)?.capacityKwp ?? 5;
      const solar = Math.max(0, capacity * 1000 * day * cloud);
      energy += (solar * 0.5) / 1000;
      battery = Math.max(20, Math.min(100, battery - (cold ? 1.1 : 1.4) * 0.5 + (solar > 900 ? 1.9 : 0)));

      const values: Partial<Record<SensorType, number>> = {
        SOLAR_POWER: round(solar, 0),
        BATTERY: round(battery, 1),
      };

      if (cold) {
        const noise = Math.sin(t / 3600000) * 0.25 + (Math.random() - 0.5) * 0.2;
        values.TEMPERATURE = round(setpoint + noise, 2);
        humidity = Math.max(55, Math.min(88, humidity + (Math.random() - 0.5) * 0.4));
        values.HUMIDITY = round(humidity, 1);
        values.DOOR = 0;
        values.COOLING = 1;
      } else {
        const pumping = day > 0.1 && battery > 25;
        const flow = pumping ? ratedFlow * (0.86 + Math.random() * 0.16) : 0;
        values.FLOW = round(flow, 1);
        values.PUMP_STATUS = pumping ? 1 : 0;
        motorTemp = pumping ? Math.min(78, motorTemp + (Math.random() - 0.2) * 0.6) : Math.max(30, motorTemp - 0.5);
        values.MOTOR_TEMP = round(motorTemp, 1);
        values.ENERGY = round(energy, 2);
        if (pumping) {
          water += flow * 30;
          operatingHours += 0.5;
        }
      }
      lastSample = values as Record<string, number>;

      for (const [type, value] of Object.entries(values) as Array<[SensorType, number]>) {
        batch.push({
          installation: installation.id,
          sensor: sensorByType.get(type)?._id,
          sensorType: type,
          value,
          unit: SENSOR_UNITS[type],
          source: 'SIMULATED',
          recordedAt: at,
          simulated: true,
          scenario: 'NORMAL',
          meta: { seed: true },
        });
      }

      if (batch.length >= 5000) {
        await SensorReadingModel.insertMany(batch, { ordered: false });
        inserted += batch.length;
        batch = [];
      }
    }
    if (batch.length) {
      await SensorReadingModel.insertMany(batch, { ordered: false });
      inserted += batch.length;
    }

    for (const [type, value] of Object.entries(lastSample) as Array<[SensorType, number]>) {
      await SensorModel.updateOne(
        { installation: installation.id, type },
        { $set: { lastValue: value, lastSeenAt: now, status: 'ONLINE', source: 'SIMULATED' } },
      );
    }

    const update: Record<string, unknown> = {};
    if (!cold) {
      update['waterPump.totalOperatingHours'] = round(operatingHours, 1);
      update['waterPump.totalWaterPumpedLitres'] = Math.round(water);
    }
    if (Object.keys(update).length) {
      await InstallationModel.updateOne({ _id: installation.id }, { $set: update });
    }
    console.log(`[seed] readings for ${installation.name}: ${inserted} samples`);
  }
}

async function seedHealth(installations: Record<string, { id: string; type: InstallationType; name: string }>) {
  for (const [key, installation] of Object.entries(installations)) {
    const critical = key === 'cs1';
    const warning = key === 'wp1';
    const score = critical ? 58 : warning ? 71 : 85 + Math.round(Math.random() * 10);
    const factors = [
      { key: 'battery', label: 'Battery health', score: Math.max(40, Math.min(98, score + 4)), weight: 0.25, detail: 'Depth-of-discharge and cycle count within expected range.' },
      { key: 'sensors', label: 'Sensor reliability', score: Math.max(45, Math.min(99, score + 8)), weight: 0.2, detail: 'Telemetry cadence and calibration status.' },
      { key: 'maintenance', label: 'Maintenance adherence', score: Math.max(35, Math.min(98, score - 6)), weight: 0.3, detail: 'Preventive service completion versus schedule.' },
      { key: 'faults', label: 'Fault frequency', score: Math.max(30, Math.min(98, score - (critical ? 18 : warning ? 8 : 0))), weight: 0.25, detail: 'Open and historical alert density.' },
    ];
    await EquipmentHealthModel.create({
      installation: installation.id,
      score,
      category: healthCategory(score),
      factors,
      summary:
        score >= 85
          ? 'Equipment is healthy and operating within design limits.'
          : score >= 70
            ? 'Minor degradation detected. Plan routine servicing soon.'
            : 'Attention required. Multiple risk factors are below target.',
      suggestedActions:
        score >= 85
          ? ['Continue monthly cleaning of solar panels']
          : score >= 70
            ? ['Inspect battery connections', 'Verify sensor calibration']
            : ['Schedule compressor inspection', 'Check battery bank capacity', 'Review open alerts'],
      calculatedAt: new Date(),
      source: 'AUTO',
    });
    await InstallationModel.updateOne({ _id: installation.id }, { $set: { lastHealthScore: score } });
  }
}

async function seedPreventive(installations: Record<string, { id: string; type: InstallationType }>) {
  const now = Date.now();
  for (const installation of Object.values(installations)) {
    if (installation.type === 'COLD_STORAGE') {
      await ServiceScheduleModel.create({
        installation: installation.id,
        name: 'Quarterly compressor and insulation service',
        basis: 'DATE',
        intervalDays: 90,
        lastServicedAt: new Date(now - 75 * 86400000),
        nextDueDate: new Date(now + (14 + Math.round(Math.random() * 20)) * 86400000),
        active: true,
        autoCreateRequest: true,
      });
    } else {
      await ServiceScheduleModel.create({
        installation: installation.id,
        name: 'Operating-hour pump service',
        basis: 'OPERATING_HOURS',
        intervalHours: 500,
        lastServiceHours: 340,
        nextDueHours: 840,
        lastServicedAt: new Date(now - 40 * 86400000),
        active: true,
        autoCreateRequest: true,
      });
    }
  }
}

async function seedAlertsAndMaintenance(
  installations: Record<string, { id: string; name: string; type: InstallationType }>,
  users: Record<string, { id: string; name: string }>,
) {
  const now = Date.now();
  const cs1 = installations.cs1;
  const wp1 = installations.wp1;
  const cs3 = installations.cs3;
  const cs2 = installations.cs2;
  const wp2 = installations.wp2;

  const tempAlert = await AlertModel.create({
    installation: cs1.id,
    ruleKey: 'CS_TEMP_HIGH',
    severity: 'CRITICAL',
    status: 'OPEN',
    title: `Chamber temperature high at ${cs1.name}`,
    message: 'Temperature 9.4°C is above the configured maximum of 8°C. Cooling efficiency is reduced.',
    sensorType: 'TEMPERATURE',
    value: 9.4,
    threshold: 8,
    firstSeenAt: new Date(now - 45 * 60000),
    lastSeenAt: new Date(now - 2 * 60000),
    occurrenceCount: 3,
    meta: { seed: true, simulated: true },
  });

  const batteryAlert = await AlertModel.create({
    installation: wp1.id,
    ruleKey: 'WP_BATTERY_LOW',
    severity: 'WARNING',
    status: 'OPEN',
    title: `Battery low at ${wp1.name}`,
    message: 'Battery state of charge is 17%, below the configured minimum of 20%. Pump availability may be limited.',
    sensorType: 'BATTERY',
    value: 17,
    threshold: 20,
    firstSeenAt: new Date(now - 3 * 3600000),
    lastSeenAt: new Date(now - 5 * 60000),
    occurrenceCount: 2,
    meta: { seed: true, simulated: true },
  });

  await AlertModel.create({
    installation: cs3.id,
    ruleKey: 'CS_DOOR_OPEN',
    severity: 'WARNING',
    status: 'ACKNOWLEDGED',
    title: `Door open at ${cs3.name}`,
    message: 'Chamber door has been open for 6 minutes. Verify loading activity.',
    sensorType: 'DOOR',
    value: 1,
    threshold: 5,
    firstSeenAt: new Date(now - 6 * 3600000),
    lastSeenAt: new Date(now - 5 * 3600000),
    acknowledgedAt: new Date(now - 5 * 3600000),
    acknowledgedBy: users.owner1.id,
    occurrenceCount: 1,
    meta: { seed: true, simulated: true },
  });

  await AlertModel.create({
    installation: cs2.id,
    ruleKey: 'CS_BATTERY_LOW',
    severity: 'WARNING',
    status: 'RESOLVED',
    title: `Battery low at ${cs2.name}`,
    message: 'Battery recovered after solar recharge.',
    sensorType: 'BATTERY',
    value: 18,
    threshold: 25,
    firstSeenAt: new Date(now - 9 * 86400000),
    lastSeenAt: new Date(now - 9 * 86400000 + 3600000),
    resolvedAt: new Date(now - 9 * 86400000 + 2 * 3600000),
    resolvedBy: users.tech1.id,
    occurrenceCount: 1,
    meta: { seed: true, simulated: true },
  });

  const requests = [
    {
      code: makeCode('MNT'),
      installation: cs1.id,
      raisedBy: users.farmer1.id,
      source: 'ALERT' as const,
      title: 'Compressor performance inspection',
      description: 'Chamber not holding temperature. Inspect compressor gas pressure and condenser coils.',
      priority: 'CRITICAL' as const,
      status: 'ASSIGNED' as const,
      dueDate: new Date(now + 1 * 86400000),
      assignedTechnician: users.tech1.id,
      alert: tempAlert._id,
      timeline: [
        { status: 'OPEN', at: new Date(now - 40 * 60000), note: 'Created automatically from a critical alert' },
        { status: 'ASSIGNED', at: new Date(now - 30 * 60000), by: users.owner1.id, note: 'Assigned to Vikram Jadhav' },
      ],
    },
    {
      code: makeCode('MNT'),
      installation: wp1.id,
      raisedBy: users.farmer1.id,
      source: 'MANUAL' as const,
      title: 'Battery bank capacity test',
      description: 'Battery drains faster than expected. Perform load test and check connections.',
      priority: 'HIGH' as const,
      status: 'IN_PROGRESS' as const,
      dueDate: new Date(now + 2 * 86400000),
      assignedTechnician: users.tech1.id,
      alert: batteryAlert._id,
      timeline: [
        { status: 'OPEN', at: new Date(now - 2 * 86400000), by: users.farmer1.id, note: 'Request created' },
        { status: 'ASSIGNED', at: new Date(now - 36 * 3600000), by: users.owner1.id, note: 'Assigned to Vikram Jadhav' },
        { status: 'IN_PROGRESS', at: new Date(now - 4 * 3600000), by: users.tech1.id, note: 'On site, running load test' },
      ],
    },
    {
      code: makeCode('MNT'),
      installation: cs2.id,
      raisedBy: users.farmer2.id,
      source: 'PREVENTIVE' as const,
      title: 'Quarterly preventive service',
      description: 'Clean condenser, check refrigerant, verify door seals and calibrate sensors.',
      priority: 'MEDIUM' as const,
      status: 'OPEN' as const,
      dueDate: new Date(now + 6 * 86400000),
      timeline: [{ status: 'OPEN', at: new Date(now - 86400000), note: 'Generated from preventive schedule' }],
    },
    {
      code: makeCode('MNT'),
      installation: cs3.id,
      raisedBy: users.farmer3.id,
      source: 'MANUAL' as const,
      title: 'Door seal replacement',
      description: 'Door gasket worn out, causing cold air leakage.',
      priority: 'MEDIUM' as const,
      status: 'RESOLVED' as const,
      dueDate: new Date(now - 2 * 86400000),
      assignedTechnician: users.tech2.id,
      timeline: [
        { status: 'OPEN', at: new Date(now - 8 * 86400000), by: users.farmer3.id, note: 'Request created' },
        { status: 'ASSIGNED', at: new Date(now - 7 * 86400000), by: users.owner1.id, note: 'Assigned to Anita Verma' },
        { status: 'IN_PROGRESS', at: new Date(now - 5 * 86400000), by: users.tech2.id, note: 'Replacement gasket procured' },
        { status: 'RESOLVED', at: new Date(now - 4 * 86400000), by: users.tech2.id, note: 'Gasket replaced and tested' },
      ],
      resolvedAt: new Date(now - 4 * 86400000),
      resolutionNotes: 'Replaced door gasket, verified seal, temperature stable at 5.2°C.',
      totalCostPaise: 185000,
    },
    {
      code: makeCode('MNT'),
      installation: wp2.id,
      raisedBy: users.farmer3.id,
      source: 'MANUAL' as const,
      title: 'Pump vibration check',
      description: 'Slight vibration observed during start-up. Check mounting bolts and impeller balance.',
      priority: 'LOW' as const,
      status: 'CLOSED' as const,
      dueDate: new Date(now - 12 * 86400000),
      assignedTechnician: users.tech3.id,
      timeline: [
        { status: 'OPEN', at: new Date(now - 20 * 86400000), by: users.farmer3.id, note: 'Request created' },
        { status: 'ASSIGNED', at: new Date(now - 19 * 86400000), by: users.owner1.id, note: 'Assigned to Suresh Nair' },
        { status: 'IN_PROGRESS', at: new Date(now - 16 * 86400000), by: users.tech3.id, note: 'Inspecting mounting' },
        { status: 'RESOLVED', at: new Date(now - 15 * 86400000), by: users.tech3.id, note: 'Bolts tightened, vibration resolved' },
        { status: 'CLOSED', at: new Date(now - 14 * 86400000), by: users.owner1.id, note: 'Verified by owner' },
      ],
      resolvedAt: new Date(now - 15 * 86400000),
      closedAt: new Date(now - 14 * 86400000),
      resolutionNotes: 'Tightened foundation bolts and aligned coupling. Vibration within tolerance.',
      totalCostPaise: 65000,
    },
  ];

  const createdRequests = await MaintenanceRequestModel.insertMany(requests);
  await AlertModel.updateOne({ _id: tempAlert._id }, { $set: { maintenanceRequest: createdRequests[0]._id } });
  await AlertModel.updateOne({ _id: batteryAlert._id }, { $set: { maintenanceRequest: createdRequests[1]._id } });

  for (const request of createdRequests) {
    if (request.assignedTechnician) {
      await TechnicianAssignmentModel.create({
        request: request._id,
        technician: request.assignedTechnician,
        assignedBy: users.owner1.id,
        notes: 'Seeded assignment',
      });
    }
  }

  const resolved = createdRequests.find((request) => request.status === 'RESOLVED');
  if (resolved) {
    await MaintenanceRecordModel.create({
      request: resolved._id,
      installation: resolved.installation,
      technician: resolved.assignedTechnician,
      startedAt: new Date(now - 5 * 86400000),
      completedAt: new Date(now - 4 * 86400000),
      diagnosis: 'Door gasket degraded, causing air leakage and temperature drift.',
      notes: 'Replaced gasket, cleaned contact surfaces and verified door alignment.',
      activities: [
        { description: 'Inspected door seal and frame', performedAt: new Date(now - 5 * 86400000), by: users.tech2.id },
        { description: 'Replaced gasket with OEM part', performedAt: new Date(now - 4 * 86400000), by: users.tech2.id },
        { description: 'Temperature stability test for 3 hours', performedAt: new Date(now - 4 * 86400000), by: users.tech2.id },
      ],
      componentsReplaced: [{ name: 'Door gasket (OEM)', quantity: 1, unitCostPaise: 135000 }],
      expenses: [{ label: 'Travel', amountPaise: 50000, note: 'Round trip' }],
      labourCostPaise: 0,
      totalCostPaise: 185000,
    });
  }

  const closed = createdRequests.find((request) => request.status === 'CLOSED');
  if (closed) {
    await MaintenanceRecordModel.create({
      request: closed._id,
      installation: closed.installation,
      technician: closed.assignedTechnician,
      startedAt: new Date(now - 16 * 86400000),
      completedAt: new Date(now - 15 * 86400000),
      diagnosis: 'Loose foundation bolts causing vibration.',
      notes: 'Tightened bolts and aligned pump coupling.',
      activities: [{ description: 'Torqued mounting bolts and aligned coupling', performedAt: new Date(now - 15 * 86400000), by: users.tech3.id }],
      componentsReplaced: [],
      expenses: [],
      labourCostPaise: 65000,
      totalCostPaise: 65000,
    });
  }

  return createdRequests;
}

async function seedFinancing(
  installations: Record<string, { id: string }>,
  users: Record<string, { id: string; name: string; role: UserRole }>,
) {
  const plans = await FinancingPlanModel.insertMany(PLANS);
  const coldPlan = plans[1];
  const pumpPlan = plans[0];
  const microPlan = plans[2];

  const farmer1 = { id: users.farmer1.id, role: 'FARMER' as UserRole, name: users.farmer1.name };
  const farmer2 = { id: users.farmer2.id, role: 'FARMER' as UserRole, name: users.farmer2.name };
  const farmer3 = { id: users.farmer3.id, role: 'FARMER' as UserRole, name: users.farmer3.name };
  const finance = { id: users.finance.id, role: 'FINANCE' as UserRole, name: users.finance.name };

  const approvedCold = await financeService.apply(farmer1, {
    installationId: installations.cs1.id,
    planId: String(coldPlan._id),
    equipmentCostPaise: 28_000_000,
    requestedAmountPaise: 24_000_000,
    downPaymentPaise: 5_000_000,
    purpose: 'Compressor upgrade and insulation replacement for onion storage',
  });
  await financeService.review(finance, String(approvedCold._id), {
    action: 'APPROVE',
    approvedAmountPaise: 22_000_000,
    notes: 'Approved after field inspection. Subsidy adjusted to approved amount.',
  });
  await new Promise((resolve) => setTimeout(resolve, 20));
  await financeService.recordPayment(finance, {
    loanId: String(approvedCold._id),
    amountPaise: 450_000,
    method: 'UPI',
    reference: 'UPI-SEED-0001',
  });

  const approvedPump = await financeService.apply(farmer3, {
    installationId: installations.wp2.id,
    planId: String(pumpPlan._id),
    equipmentCostPaise: 32_000_000,
    requestedAmountPaise: 28_000_000,
    downPaymentPaise: 4_000_000,
    purpose: 'Solar pump capacity upgrade for 12-acre canal command',
  });
  await financeService.review(finance, String(approvedPump._id), {
    action: 'APPROVE',
    approvedAmountPaise: 28_000_000,
    notes: 'PM-KUSUM eligibility verified for the landholding.',
  });

  const submitted = await financeService.apply(farmer2, {
    installationId: installations.cs2.id,
    planId: String(coldPlan._id),
    equipmentCostPaise: 35_000_000,
    requestedAmountPaise: 25_000_000,
    downPaymentPaise: 5_500_000,
    purpose: 'Add a second handling chamber for potato pre-cooling',
  });

  const underReview = await financeService.apply(farmer2, {
    installationId: installations.wp3.id,
    planId: String(microPlan._id),
    equipmentCostPaise: 30_000_000,
    requestedAmountPaise: 26_000_000,
    downPaymentPaise: 2_000_000,
    purpose: 'Replace diesel pump with solar pump and drip network',
  });
  await financeService.review(finance, String(underReview._id), { action: 'UNDER_REVIEW' });

  const rejected = await financeService.apply(farmer1, {
    installationId: installations.wp1.id,
    planId: String(microPlan._id),
    equipmentCostPaise: 14_000_000,
    requestedAmountPaise: 12_000_000,
    downPaymentPaise: 1_000_000,
    purpose: 'Second pump for fodder field',
  });
  await financeService.review(finance, String(rejected._id), {
    action: 'REJECT',
    rejectionReason: 'Land records do not match the applicant for this survey number. Please reapply with updated documents.',
  });

  const older = new Date(Date.now() - 38 * 86400000);
  const older2 = new Date(Date.now() - 25 * 86400000);
  await LoanApplicationModel.updateOne({ _id: approvedCold._id }, { $set: { appliedAt: older, reviewedAt: new Date(older.getTime() + 2 * 86400000) } });
  await LoanApplicationModel.updateOne({ _id: approvedPump._id }, { $set: { appliedAt: older2, reviewedAt: new Date(older2.getTime() + 3 * 86400000) } });
  await LoanApplicationModel.updateOne({ _id: submitted._id }, { $set: { appliedAt: new Date(Date.now() - 4 * 86400000) } });
  await LoanApplicationModel.updateOne({ _id: underReview._id }, { $set: { appliedAt: new Date(Date.now() - 9 * 86400000) } });
  await LoanApplicationModel.updateOne({ _id: rejected._id }, { $set: { appliedAt: new Date(Date.now() - 16 * 86400000) } });

  const schedules = await RepaymentScheduleModel.find({ loan: { $in: [approvedCold._id, approvedPump._id] } });
  const firstSchedule = schedules.find((schedule) => String(schedule.loan) === String(approvedCold._id));
  if (firstSchedule) {
    const first = firstSchedule.instalments[0];
    first.paidPaise = 200_000;
    first.status = 'PAID';
    first.paidAt = new Date(Date.now() - 5 * 86400000);
    await firstSchedule.save();
    await PaymentModel.updateOne(
      { loan: approvedCold._id, reference: 'UPI-SEED-0001' },
      { $set: { amountPaise: 200_000, instalmentNo: first.no, schedule: firstSchedule._id } },
    );
  }
  const coldLoan = await LoanApplicationModel.findById(approvedCold._id);
  if (coldLoan && firstSchedule) {
    const totalPaid = firstSchedule.instalments.reduce((sum, inst) => sum + (inst.paidPaise ?? 0), 0);
    coldLoan.outstandingBalancePaise = Math.max(0, (coldLoan.totalPayablePaise ?? 0) - totalPaid);
    await coldLoan.save();
  }

  const subsidies = await SubsidyModel.find().lean();
  console.log(`[seed] financing: ${plans.length} plans, 2 approved loans, ${subsidies.length} subsidies`);
}

async function seedNotifications(
  installations: Record<string, { id: string; name: string }>,
  users: Record<string, { id: string }>,
) {
  await notificationService.notifyUsers([users.owner1.id, users.farmer1.id, users.admin.id], {
    category: 'ALERT',
    severity: 'CRITICAL',
    title: 'Critical temperature alert',
    message: `${installations.cs1.name} is above its maximum temperature. A technician has been assigned.`,
    link: '/alerts',
  });
  await notificationService.notifyUsers([users.finance.id, users.admin.id], {
    category: 'FINANCE',
    severity: 'INFO',
    title: 'Financing application awaiting review',
    message: 'A cold chain equipment loan is awaiting your review.',
    link: '/financing',
  });
  await notificationService.notifyUsers([users.tech1.id], {
    category: 'ASSIGNMENT',
    severity: 'WARNING',
    title: 'New task assigned',
    message: `Compressor performance inspection at ${installations.cs1.name}.`,
    link: '/maintenance',
  });
  await notificationService.notifyUsers([users.owner2.id], {
    category: 'PREVENTIVE',
    severity: 'INFO',
    title: 'Preventive service due soon',
    message: `${installations.cs2.name} is due for quarterly preventive service in 6 days.`,
    link: '/maintenance',
  });
}

async function seedReferenceData() {
  await FaultRuleModel.insertMany(FAULT_RULES.map((rule) => ({ ...rule, enabled: true, durationSeconds: 0 })));
  await SystemSettingModel.insertMany(
    DEFAULT_SETTINGS.map((setting) => ({
      key: setting.key,
      value: setting.value,
      description: setting.description,
      updatedBy: undefined,
    })),
  );
  await SimulationScenarioModel.create({
    installation: (await InstallationModel.findOne({ code: /^CS-/ }).lean())?._id,
    scenario: 'NORMAL',
    active: true,
    startedAt: new Date(Date.now() - 14 * 86400000),
    endedAt: new Date(Date.now() - 13 * 86400000),
    note: 'Baseline scenario established during commissioning',
  });
}

export async function runSeed(fresh = false) {
  if (fresh && env.isProd) {
    console.error('[seed] refusing to drop the database in production');
    process.exit(1);
  }
  console.log(`[seed] connected to ${mongoose.connection.name}`);

  if (fresh) {
    await InstallationModel.db.dropDatabase();
    console.log('[seed] dropped database');
  } else {
    const collections = [
      UserModel, InstallationModel, SensorModel, SensorReadingModel, FaultRuleModel, FinancingPlanModel,
      LoanApplicationModel, RepaymentScheduleModel, PaymentModel, SubsidyModel, AlertModel,
      MaintenanceRequestModel, MaintenanceRecordModel, TechnicianAssignmentModel, ServiceScheduleModel,
      EquipmentHealthModel, SimulationScenarioModel, SystemSettingModel,
    ];
    for (const model of collections) {
      await (model as { deleteMany: (filter: object) => Promise<unknown> }).deleteMany({});
    }
    const { NotificationModel } = await import('../models/Notification');
    const { AuditLogModel } = await import('../models/AuditLog');
    await NotificationModel.deleteMany({});
    await AuditLogModel.deleteMany({});
    console.log('[seed] cleared demo collections');
  }

  const users = await seedUsers();
  console.log(`[seed] ${Object.keys(users).length} users`);
  const installations = await seedInstallations(users);
  console.log(`[seed] ${Object.keys(installations).length} installations`);
  await seedReadings(installations);
  await seedHealth(installations);
  await seedPreventive(installations);
  await seedAlertsAndMaintenance(installations, users);
  await seedFinancing(installations, users);
  await seedNotifications(installations, users);
  await seedReferenceData();

  await auditService.log({
    userName: 'Seed Script',
    action: 'DATABASE_SEEDED',
    entityType: 'System',
    entityId: 'seed',
    changes: { fresh, installations: Object.keys(installations).length, users: Object.keys(users).length, simulated: true },
  });

  console.log('\n[seed] complete. Demo accounts (password: Sunphora@2026):');
  for (const user of USERS) {
    console.log(`  ${user.role.padEnd(12)} ${user.email}`);
  }
  console.log('\n[seed] all sensor telemetry is simulated for demonstration.');
}

async function main() {
  await connectDB();
  await runSeed(process.argv.includes('--fresh'));
  await disconnectDB();
}

if (require.main === module) {
  main().catch(async (error) => {
    console.error('[seed] failed', error);
    await disconnectDB().catch(() => undefined);
    process.exit(1);
  });
}
