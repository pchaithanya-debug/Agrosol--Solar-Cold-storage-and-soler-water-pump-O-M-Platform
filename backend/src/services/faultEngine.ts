import { AlertModel } from '../models/Alert';
import { FaultRuleModel } from '../models/FaultRule';
import { InstallationModel, type Installation, type InstallationDoc } from '../models/Installation';
import { UserModel } from '../models/User';
import { SENSORS_BY_TYPE, type AlertSeverity, type InstallationType, type Priority, type SensorType } from '../constants';
import { sensorService } from './sensorService';
import { maintenanceService } from './maintenanceService';
import { notificationService } from './notificationService';
import { auditService } from './auditService';
import { emitToInstallation, emitToRole, emitToUser } from './realtime';

export interface Snapshot {
  values: Partial<Record<SensorType, number>>;
  recordedAt: Date;
  previousValues?: Partial<Record<SensorType, number>>;
  previousRecordedAt?: Date;
}

interface RuleEval {
  triggered: boolean;
  value?: number;
  threshold?: number;
}

interface RuleContext {
  values: Partial<Record<SensorType, number>>;
  previousValues: Partial<Record<SensorType, number>>;
  previousRecordedAt?: Date;
  now: Date;
  installation: InstallationDoc;
  thresholds: Record<string, number>;
  pumpRunHours: number;
}

interface RuleDefinition {
  key: string;
  name: string;
  installationType: InstallationType;
  sensorType: SensorType;
  defaultSeverity: AlertSeverity;
  defaultDurationSeconds: number;
  autoMaintenance: boolean;
  maintenancePriority: Priority;
  title: (installation: InstallationDoc, value?: number) => string;
  describe: (value: number | undefined, threshold: number | undefined) => string;
  evaluate: (ctx: RuleContext) => RuleEval;
}

interface RuleConfig {
  key: string;
  enabled: boolean;
  severity: AlertSeverity;
  durationSeconds: number;
  autoMaintenance: boolean;
  maintenancePriority: Priority;
  thresholdOverride?: number | null;
}

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

const RULES: RuleDefinition[] = [
  {
    key: 'CS_TEMP_HIGH',
    name: 'Cold-storage temperature above limit',
    installationType: 'COLD_STORAGE',
    sensorType: 'TEMPERATURE',
    defaultSeverity: 'CRITICAL',
    defaultDurationSeconds: 30,
    autoMaintenance: true,
    maintenancePriority: 'HIGH',
    title: (installation, value) => `High temperature in ${installation.name}`,
    describe: (value, threshold) => `Temperature ${value?.toFixed(1)}°C exceeded configured maximum ${threshold}°C.`,
    evaluate: ({ values, thresholds }) => {
      const temperature = num(values.TEMPERATURE);
      const max = thresholds.maxTemperature ?? 8;
      return { triggered: temperature !== undefined && temperature > max, value: temperature, threshold: max };
    },
  },
  {
    key: 'CS_TEMP_LOW',
    name: 'Cold-storage temperature below limit',
    installationType: 'COLD_STORAGE',
    sensorType: 'TEMPERATURE',
    defaultSeverity: 'CRITICAL',
    defaultDurationSeconds: 60,
    autoMaintenance: true,
    maintenancePriority: 'HIGH',
    title: (installation, value) => `Low temperature in ${installation.name}`,
    describe: (value, threshold) => `Temperature ${value?.toFixed(1)}°C fell below configured minimum ${threshold}°C.`,
    evaluate: ({ values, thresholds }) => {
      const temperature = num(values.TEMPERATURE);
      const min = thresholds.minTemperature ?? 2;
      return { triggered: temperature !== undefined && temperature < min, value: temperature, threshold: min };
    },
  },
  {
    key: 'CS_RAPID_RISE',
    name: 'Rapid cold-storage temperature rise',
    installationType: 'COLD_STORAGE',
    sensorType: 'TEMPERATURE',
    defaultSeverity: 'CRITICAL',
    defaultDurationSeconds: 0,
    autoMaintenance: true,
    maintenancePriority: 'HIGH',
    title: (installation) => `Rapid temperature rise in ${installation.name}`,
    describe: (value, threshold) => `Temperature rising at ${value?.toFixed(2)}°C/min (limit ${threshold}°C/min).`,
    evaluate: ({ values, previousValues, previousRecordedAt, now, thresholds }) => {
      const temperature = num(values.TEMPERATURE);
      const previous = num(previousValues.TEMPERATURE);
      const maxRate = thresholds.maxTemperatureRisePerMin ?? 0.6;
      if (temperature === undefined || previous === undefined || !previousRecordedAt) {
        return { triggered: false, value: undefined, threshold: maxRate };
      }
      const minutes = (now.getTime() - new Date(previousRecordedAt).getTime()) / 60000;
      if (minutes <= 0 || minutes > 30) return { triggered: false, value: undefined, threshold: maxRate };
      const rate = (temperature - previous) / minutes;
      return { triggered: rate > maxRate, value: Math.round(rate * 100) / 100, threshold: maxRate };
    },
  },
  {
    key: 'CS_DOOR_OPEN',
    name: 'Cold-storage door left open',
    installationType: 'COLD_STORAGE',
    sensorType: 'DOOR',
    defaultSeverity: 'WARNING',
    defaultDurationSeconds: 300,
    autoMaintenance: false,
    maintenancePriority: 'MEDIUM',
    title: (installation) => `Door open at ${installation.name}`,
    describe: (_value, threshold) => `Door has remained open beyond ${threshold} seconds.`,
    evaluate: ({ values }) => {
      const door = num(values.DOOR);
      return { triggered: door === 1, value: door, threshold: 1 };
    },
  },
  {
    key: 'CS_COOLING_FAILURE',
    name: 'Cooling system failure',
    installationType: 'COLD_STORAGE',
    sensorType: 'COOLING',
    defaultSeverity: 'CRITICAL',
    defaultDurationSeconds: 60,
    autoMaintenance: true,
    maintenancePriority: 'CRITICAL',
    title: (installation) => `Cooling failure at ${installation.name}`,
    describe: (value) => `Cooling system reported OFF while temperature is above the configured maximum.`,
    evaluate: ({ values, thresholds }) => {
      const cooling = num(values.COOLING);
      const temperature = num(values.TEMPERATURE);
      const max = thresholds.maxTemperature ?? 8;
      return {
        triggered: cooling === 0 && temperature !== undefined && temperature > max,
        value: cooling,
        threshold: max,
      };
    },
  },
  {
    key: 'CS_BATTERY_LOW',
    name: 'Cold-storage battery low',
    installationType: 'COLD_STORAGE',
    sensorType: 'BATTERY',
    defaultSeverity: 'WARNING',
    defaultDurationSeconds: 60,
    autoMaintenance: false,
    maintenancePriority: 'MEDIUM',
    title: (installation, value) => `Low battery at ${installation.name}`,
    describe: (value, threshold) => `Battery at ${value}% (below ${threshold}%).`,
    evaluate: ({ values, thresholds }) => {
      const battery = num(values.BATTERY);
      const min = thresholds.minBattery ?? 25;
      return { triggered: battery !== undefined && battery < min, value: battery, threshold: min };
    },
  },
  {
    key: 'WP_PUMP_FAILURE',
    name: 'Solar water pump unexpected shutdown',
    installationType: 'WATER_PUMP',
    sensorType: 'PUMP_STATUS',
    defaultSeverity: 'CRITICAL',
    defaultDurationSeconds: 60,
    autoMaintenance: true,
    maintenancePriority: 'CRITICAL',
    title: (installation) => `Pump failure at ${installation.name}`,
    describe: () => `Pump is stopped while solar generation and battery are sufficient for operation.`,
    evaluate: ({ values }) => {
      const pump = num(values.PUMP_STATUS);
      const solar = num(values.SOLAR_POWER) ?? 0;
      const battery = num(values.BATTERY) ?? 0;
      return { triggered: pump === 0 && solar > 150 && battery > 20, value: pump, threshold: 1 };
    },
  },
  {
    key: 'WP_LOW_FLOW',
    name: 'Solar water pump low flow',
    installationType: 'WATER_PUMP',
    sensorType: 'FLOW',
    defaultSeverity: 'WARNING',
    defaultDurationSeconds: 60,
    autoMaintenance: false,
    maintenancePriority: 'MEDIUM',
    title: (installation, value) => `Low water flow at ${installation.name}`,
    describe: (value, threshold) => `Flow rate ${value?.toFixed(1)} L/min fell below ${threshold} L/min while pumping.`,
    evaluate: ({ values, thresholds, installation }) => {
      const flow = num(values.FLOW);
      const pump = num(values.PUMP_STATUS);
      const rated = installation.waterPump?.ratedFlowLpm ?? 0;
      const threshold = thresholds.minFlowLpm || Math.round(rated * 0.4) || 5;
      return { triggered: pump === 1 && flow !== undefined && flow < threshold, value: flow, threshold };
    },
  },
  {
    key: 'WP_MOTOR_OVERHEAT',
    name: 'Pump motor overheating',
    installationType: 'WATER_PUMP',
    sensorType: 'MOTOR_TEMP',
    defaultSeverity: 'CRITICAL',
    defaultDurationSeconds: 30,
    autoMaintenance: true,
    maintenancePriority: 'HIGH',
    title: (installation, value) => `Motor overheating at ${installation.name}`,
    describe: (value, threshold) => `Motor temperature ${value?.toFixed(1)}°C exceeded ${threshold}°C.`,
    evaluate: ({ values, thresholds }) => {
      const motor = num(values.MOTOR_TEMP);
      const max = thresholds.maxMotorTempC ?? 85;
      return { triggered: motor !== undefined && motor > max, value: motor, threshold: max };
    },
  },
  {
    key: 'WP_BATTERY_LOW',
    name: 'Pump battery low',
    installationType: 'WATER_PUMP',
    sensorType: 'BATTERY',
    defaultSeverity: 'WARNING',
    defaultDurationSeconds: 60,
    autoMaintenance: false,
    maintenancePriority: 'MEDIUM',
    title: (installation, value) => `Low battery at ${installation.name}`,
    describe: (value, threshold) => `Battery at ${value}% (below ${threshold}%).`,
    evaluate: ({ values, thresholds }) => {
      const battery = num(values.BATTERY);
      const min = thresholds.minBattery ?? 20;
      return { triggered: battery !== undefined && battery < min, value: battery, threshold: min };
    },
  },
  {
    key: 'WP_ABNORMAL_RUNTIME',
    name: 'Abnormally long pump operation',
    installationType: 'WATER_PUMP',
    sensorType: 'PUMP_STATUS',
    defaultSeverity: 'WARNING',
    defaultDurationSeconds: 0,
    autoMaintenance: false,
    maintenancePriority: 'MEDIUM',
    title: (installation) => `Pump running abnormally long at ${installation.name}`,
    describe: (value, threshold) => `Continuous runtime ${value?.toFixed(1)}h exceeded ${threshold}h.`,
    evaluate: ({ pumpRunHours, thresholds }) => {
      const limit = thresholds.maxContinuousRunHours ?? 10;
      return { triggered: limit > 0 && pumpRunHours > limit, value: Math.round(pumpRunHours * 10) / 10, threshold: limit };
    },
  },
];

function rulesForType(type: InstallationType): RuleDefinition[] {
  return RULES.filter((rule) => rule.installationType === type);
}

const conditionSince = new Map<string, number>();
const previousSnapshots = new Map<string, { values: Partial<Record<SensorType, number>>; at: Date }>();
const pumpRunSince = new Map<string, number>();
let ruleCache: { at: number; configs: RuleConfig[] } | null = null;
let lastEscalation = 0;

export function invalidateRuleCache(): void {
  ruleCache = null;
}

async function getRuleConfigs(): Promise<Map<string, RuleConfig>> {
  if (ruleCache && Date.now() - ruleCache.at < 30_000) {
    return new Map(ruleCache.configs.map((c) => [c.key, c]));
  }
  const docs = await FaultRuleModel.find({}).lean();
  const configs: RuleConfig[] = docs.map((doc) => ({
    key: doc.key,
    enabled: doc.enabled,
    severity: doc.severity as AlertSeverity,
    durationSeconds: doc.durationSeconds ?? 0,
    autoMaintenance: doc.autoMaintenance ?? false,
    maintenancePriority: (doc.maintenancePriority ?? 'HIGH') as Priority,
    thresholdOverride: doc.thresholdOverride ?? null,
  }));
  ruleCache = { at: Date.now(), configs };
  return new Map(configs.map((c) => [c.key, c]));
}

function configFor(def: RuleDefinition, configs: Map<string, RuleConfig>): RuleConfig {
  return (
    configs.get(def.key) ?? {
      key: def.key,
      enabled: true,
      severity: def.defaultSeverity,
      durationSeconds: def.defaultDurationSeconds,
      autoMaintenance: def.autoMaintenance,
      maintenancePriority: def.maintenancePriority,
      thresholdOverride: null,
    }
  );
}

function requiredSeconds(def: RuleDefinition, config: RuleConfig, thresholds: Record<string, number>): number {
  if (def.key === 'CS_DOOR_OPEN') return thresholds.maxDoorOpenSeconds ?? config.durationSeconds;
  return config.durationSeconds;
}

async function adminIds(): Promise<string[]> {
  const admins = await UserModel.find({ role: 'SUPER_ADMIN', active: true }).select('_id').lean();
  return admins.map((a) => String(a._id));
}

async function activateAlert(
  installation: InstallationDoc,
  def: RuleDefinition,
  config: RuleConfig,
  evaluation: RuleEval,
  now: Date,
): Promise<{ created: boolean; alert?: Record<string, unknown> }> {
  const installationId = String(installation._id);
  const existing = await AlertModel.findOne({
    installation: installation._id,
    ruleKey: def.key,
    status: { $in: ['OPEN', 'ACKNOWLEDGED'] },
  });
  if (existing) {
    const previousSeenAt = new Date(existing.lastSeenAt ?? now).getTime();
    if (evaluation.value !== undefined) existing.value = evaluation.value;
    if (now.getTime() - previousSeenAt > 5 * 60 * 1000) {
      existing.occurrenceCount = (existing.occurrenceCount ?? 1) + 1;
    }
    existing.lastSeenAt = now;
    await existing.save();
    return { created: false };
  }

  const threshold = config.thresholdOverride ?? evaluation.threshold;
  const message = def.describe(evaluation.value, threshold);
  const alert = await AlertModel.create({
    installation: installation._id,
    ruleKey: def.key,
    severity: config.severity,
    status: 'OPEN',
    title: def.title(installation, evaluation.value),
    message,
    sensorType: def.sensorType,
    value: evaluation.value,
    threshold,
    firstSeenAt: now,
    lastSeenAt: now,
    occurrenceCount: 1,
    meta: { ruleName: def.name, simulated: true },
  });

  const admins = await adminIds();
  const recipients = [
    String(installation.owner),
    installation.farmer ? String(installation.farmer) : undefined,
    ...admins,
  ];
  await notificationService.notifyUsers(recipients, {
    category: 'ALERT',
    severity: config.severity === 'CRITICAL' ? 'CRITICAL' : 'WARNING',
    title: `${config.severity === 'CRITICAL' ? 'Critical' : 'Warning'}: ${def.title(installation, evaluation.value)}`,
    message,
    link: `/alerts`,
    meta: { installationId, alertId: String(alert._id), ruleKey: def.key },
  });
  await auditService.log({
    action: 'ALERT_CREATED',
    entityType: 'Alert',
    entityId: String(alert._id),
    changes: { installation: installationId, ruleKey: def.key, severity: config.severity },
  });
  emitToInstallation(installationId, 'alert:new', alert.toJSON());
  recipients.filter(Boolean).forEach((userId) => emitToUser(String(userId), 'alert:new', alert.toJSON()));

  if (config.autoMaintenance) {
    await maintenanceService.createFromAlert(installation, String(alert._id), {
      title: `Automatic work order: ${def.name}`,
      description: `${message} Installation: ${installation.name} (${installation.code}). Automatically created from a critical rule.`,
      priority: config.maintenancePriority,
    });
  }
  return { created: true, alert: alert.toJSON() };
}

async function resolveOpenAlert(installationId: TypesObjectIdLike, key: string, note: string) {
  const open = await AlertModel.findOne({
    installation: installationId,
    ruleKey: key,
    status: { $in: ['OPEN', 'ACKNOWLEDGED'] },
  });
  if (!open) return null;
  open.status = 'RESOLVED';
  open.resolvedAt = new Date();
  open.meta = { ...(open.meta as Record<string, unknown> | undefined), resolutionNote: note };
  await open.save();
  emitToInstallation(String(installationId), 'alert:resolved', open.toJSON());
  if (open.severity === 'CRITICAL') {
    const installation = await InstallationModel.findById(installationId).lean();
    if (installation) {
      await notificationService.notifyUsers(
        [String(installation.owner), installation.farmer ? String(installation.farmer) : undefined],
        {
          category: 'ALERT',
          severity: 'SUCCESS',
          title: 'Equipment condition recovered',
          message: `${open.title} — condition cleared automatically.`,
          link: '/alerts',
        },
      );
    }
  }
  await auditService.log({
    action: 'ALERT_AUTO_RESOLVED',
    entityType: 'Alert',
    entityId: String(open._id),
    changes: { ruleKey: key },
  });
  return open;
}

type TypesObjectIdLike = import('mongoose').Types.ObjectId | string;

async function refreshOperationalStatus(installation: InstallationDoc): Promise<void> {
  if (!installation.active) {
    if (installation.operationalStatus !== 'INACTIVE') {
      installation.operationalStatus = 'INACTIVE';
      await installation.save();
    }
    return;
  }
  const installationId = installation._id;
  const [critical, warning, silence] = await Promise.all([
    AlertModel.countDocuments({ installation: installationId, status: { $in: ['OPEN', 'ACKNOWLEDGED'] }, severity: 'CRITICAL' }),
    AlertModel.countDocuments({ installation: installationId, status: { $in: ['OPEN', 'ACKNOWLEDGED'] }, severity: 'WARNING' }),
    AlertModel.exists({
      installation: installationId,
      ruleKey: { $in: ['CS_SENSOR_OFFLINE', 'WP_SENSOR_OFFLINE'] },
      status: { $in: ['OPEN', 'ACKNOWLEDGED'] },
    }),
  ]);
  let status: Installation['operationalStatus'] = 'OPERATIONAL';
  if (silence) status = 'OFFLINE';
  else if (critical > 0) status = 'CRITICAL';
  else if (warning > 0) status = 'WARNING';
  installation.lastEvaluatedAt = new Date();
  const previous = installation.operationalStatus;
  installation.operationalStatus = status;
  await installation.save();
  if (previous !== status) {
    emitToInstallation(String(installation._id), 'installation:status', {
      installationId: String(installation._id),
      status,
      previous,
      at: new Date().toISOString(),
    });
    emitToRole('SUPER_ADMIN', 'installation:status', {
      installationId: String(installation._id),
      status,
      previous,
      at: new Date().toISOString(),
    });
  }
}

export const faultEngine = {
  async evaluate(
    installation: InstallationDoc,
    snapshot: Snapshot,
  ): Promise<{ created: number; resolved: number }> {
    const installationId = String(installation._id);
    const thresholds = (installation.thresholds ?? {}) as unknown as Record<string, number>;
    const configs = await getRuleConfigs();
    const prevInState = previousSnapshots.get(installationId);
    const previousValues = snapshot.previousValues ?? prevInState?.values ?? {};
    const previousAt = snapshot.previousRecordedAt ?? prevInState?.at;

    const pumpOn = snapshot.values.PUMP_STATUS === 1 || (snapshot.values.FLOW ?? 0) > 0;
    if (pumpOn) {
      if (!pumpRunSince.has(installationId)) pumpRunSince.set(installationId, Date.now());
    } else {
      pumpRunSince.delete(installationId);
    }
    const pumpRunHours = pumpRunSince.has(installationId)
      ? (Date.now() - (pumpRunSince.get(installationId) as number)) / 3_600_000
      : 0;

    let created = 0;
    let resolved = 0;
    const now = snapshot.recordedAt;

    for (const def of rulesForType(installation.type as InstallationType)) {
      const config = configFor(def, configs);
      if (!config.enabled) continue;
      const evaluation = def.evaluate({
        values: snapshot.values,
        previousValues,
        previousRecordedAt: previousAt,
        now,
        installation,
        thresholds,
        pumpRunHours,
      });
      const key = `${installationId}:${def.key}`;
      if (evaluation.triggered) {
        const since = conditionSince.get(key) ?? now.getTime();
        if (!conditionSince.has(key)) conditionSince.set(key, now.getTime());
        const durationSeconds = (now.getTime() - since) / 1000;
        if (durationSeconds >= requiredSeconds(def, config, thresholds)) {
          const result = await activateAlert(installation, def, config, evaluation, now);
          if (result.created) created += 1;
        }
      } else {
        conditionSince.delete(key);
        const resolvedAlert = await resolveOpenAlert(installation._id, def.key, 'Condition cleared automatically');
        if (resolvedAlert) resolved += 1;
      }
    }

    previousSnapshots.set(installationId, { values: { ...snapshot.values }, at: now });
    await refreshOperationalStatus(installation);
    return { created, resolved };
  },

  async evaluateSensorSilence(installationId: string): Promise<{ offline: boolean }> {
    const installation = await InstallationModel.findById(installationId);
    if (!installation || !installation.active) return { offline: false };
    const thresholds = (installation.thresholds ?? {}) as unknown as Record<string, number>;
    const silenceLimit = thresholds.maxSensorSilenceSeconds ?? 120;
    const latest = await sensorService.lastReadingAt(installationId);
    const now = Date.now();
    if (latest && now - latest.getTime() <= silenceLimit * 1000) {
      const resolved = await resolveOpenAlertOfType(installation, 'SENSOR_OFFLINE', 'Telemetry restored');
      await sensorService.markOnline(installationId, SENSORS_BY_TYPE[installation.type as InstallationType] ?? []);
      if (resolved) await refreshOperationalStatus(installation);
      return { offline: false };
    }
    const created = (installation as unknown as { createdAt?: Date }).createdAt ?? installation.installedAt;
    const sinceInstallMs = created ? new Date(created).getTime() : Number.NaN;
    if (!latest && Number.isFinite(sinceInstallMs) && now - sinceInstallMs < silenceLimit * 1000) {
      return { offline: false };
    }
    const ruleKey = installation.type === 'COLD_STORAGE' ? 'CS_SENSOR_OFFLINE' : 'WP_SENSOR_OFFLINE';
    const existing = await AlertModel.findOne({
      installation: installation._id,
      ruleKey,
      status: { $in: ['OPEN', 'ACKNOWLEDGED'] },
    });
    if (!existing) {
      await sensorService.markAllOffline(installationId);
      const def = sensorOfflineDefinition(installation.type as InstallationType);
      const configs = await getRuleConfigs();
      const config = configFor(def, configs);
      await activateAlert(installation, def, config, { triggered: true, value: latest ? 1 : 0 }, new Date());
      await refreshOperationalStatus(installation);
    }
    return { offline: true };
  },

  async escalateStaleAlerts(minutes = 30): Promise<number> {
    if (Date.now() - lastEscalation < 5 * 60 * 1000) return 0;
    lastEscalation = Date.now();
    const cutoff = new Date(Date.now() - minutes * 60 * 1000);
    const stale = await AlertModel.find({ status: 'OPEN', severity: 'WARNING', firstSeenAt: { $lte: cutoff } });
    let escalated = 0;
    for (const alert of stale) {
      alert.severity = 'CRITICAL';
      alert.meta = { ...(alert.meta as Record<string, unknown> | undefined), escalatedAt: new Date(), escalationNote: `Escalated after ${minutes} minutes unresolved` };
      await alert.save();
      emitToInstallation(String(alert.installation), 'alert:escalated', alert.toJSON());
      const installation = await InstallationModel.findById(alert.installation).lean();
      if (installation) {
        await notificationService.notifyUsers(
          [String(installation.owner), installation.farmer ? String(installation.farmer) : undefined],
          {
            category: 'ALERT',
            severity: 'CRITICAL',
            title: 'Alert escalated to critical',
            message: `${alert.title} has been unresolved for over ${minutes} minutes.`,
            link: '/alerts',
          },
        );
      }
      escalated += 1;
    }
    return escalated;
  },

  async recomputeStatus(installationId: string): Promise<void> {
    const installation = await InstallationModel.findById(installationId);
    if (installation) await refreshOperationalStatus(installation);
  },
};

const sensorServiceTypes: Record<string, true> = {
  TEMPERATURE: true,
  HUMIDITY: true,
  SOLAR_POWER: true,
  BATTERY: true,
  DOOR: true,
  COOLING: true,
  FLOW: true,
  MOTOR_TEMP: true,
  PUMP_STATUS: true,
  ENERGY: true,
};

function sensorOfflineDefinition(type: InstallationType): RuleDefinition {
  return {
    key: type === 'COLD_STORAGE' ? 'CS_SENSOR_OFFLINE' : 'WP_SENSOR_OFFLINE',
    name: 'Sensor communication failure',
    installationType: type,
    sensorType: 'BATTERY',
    defaultSeverity: 'WARNING',
    defaultDurationSeconds: 0,
    autoMaintenance: false,
    maintenancePriority: 'HIGH',
    title: (installation) => `Sensor communication lost at ${installation.name}`,
    describe: () => 'No telemetry has been received from this installation within the configured silence window.',
    evaluate: () => ({ triggered: true }),
  };
}

async function resolveOpenAlertOfType(installation: InstallationDoc, suffix: string, note: string) {
  const ruleKey = `${installation.type === 'COLD_STORAGE' ? 'CS' : 'WP'}_${suffix}`;
  return resolveOpenAlert(installation._id, ruleKey, note);
}
