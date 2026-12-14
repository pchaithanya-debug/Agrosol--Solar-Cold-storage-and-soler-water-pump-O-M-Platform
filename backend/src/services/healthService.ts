import { Types } from 'mongoose';
import { InstallationModel } from '../models/Installation';
import { AlertModel } from '../models/Alert';
import { EquipmentHealthModel } from '../models/EquipmentHealth';
import { MaintenanceRequestModel } from '../models/MaintenanceRequest';
import { SensorModel } from '../models/Sensor';
import { healthCategory } from '../constants';
import { notFound } from '../utils/AppError';
import { sensorService } from './sensorService';

interface Factor {
  key: string;
  label: string;
  score: number;
  weight: number;
  detail: string;
}

const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

const lastComputed = new Map<string, number>();

/**
 * Indicative software health score (0-100). Weights:
 *  sensor availability 20%, battery 20%, alert burden 30%,
 *  maintenance hygiene 15%, operating conditions 15%.
 * This is not certified diagnostic equipment health.
 */
export const healthService = {
  async compute(installationId: string, source: 'AUTO' | 'MANUAL' = 'AUTO') {
    const installation = await InstallationModel.findById(installationId);
    if (!installation) throw notFound('Installation not found');
    const id = new Types.ObjectId(installationId);
    const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [sensors, latest, openAlerts, recentAlerts, openMaintenance, overdueMaintenance, latestHealth] = await Promise.all([
      SensorModel.find({ installation: id }).lean(),
      sensorService.latestMap(installationId),
      AlertModel.find({ installation: id, status: { $in: ['OPEN', 'ACKNOWLEDGED'] } }).lean(),
      AlertModel.countDocuments({ installation: id, firstSeenAt: { $gte: since7d } }),
      MaintenanceRequestModel.countDocuments({ installation: id, status: { $in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS'] } }),
      MaintenanceRequestModel.countDocuments({
        installation: id,
        status: { $in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS'] },
        dueDate: { $lt: new Date() },
      }),
      EquipmentHealthModel.findOne({ installation: id }).sort({ calculatedAt: -1 }).lean(),
    ]);

    const totalSensors = sensors.length || 1;
    const onlineSensors = sensors.filter((s) => s.status === 'ONLINE').length;
    const sensorScore = clamp((onlineSensors / totalSensors) * 100);

    const batteryValue = latest.BATTERY?.value;
    const batteryScore = batteryValue === undefined ? 70 : clamp(batteryValue);

    const criticalOpen = openAlerts.filter((a) => a.severity === 'CRITICAL').length;
    const warningOpen = openAlerts.filter((a) => a.severity === 'WARNING').length;
    const alertScore = clamp(100 - criticalOpen * 30 - warningOpen * 10 - Math.max(0, recentAlerts - 5) * 3);

    const maintenanceScore = clamp(100 - openMaintenance * 12 - overdueMaintenance * 20 + (openMaintenance === 0 ? 5 : 0));

    let operationScore = 100;
    let operationDetail = 'Operating within configured parameters';
    if (installation.type === 'COLD_STORAGE') {
      const temp = latest.TEMPERATURE?.value;
      const min = installation.thresholds?.minTemperature ?? 2;
      const max = installation.thresholds?.maxTemperature ?? 8;
      if (temp === undefined) {
        operationScore = 55;
        operationDetail = 'Temperature telemetry unavailable';
      } else if (temp < min) {
        operationScore = clamp(100 - (min - temp) * 18);
        operationDetail = `Temperature ${temp.toFixed(1)}°C below configured minimum ${min}°C`;
      } else if (temp > max) {
        operationScore = clamp(100 - (temp - max) * 18);
        operationDetail = `Temperature ${temp.toFixed(1)}°C above configured maximum ${max}°C`;
      } else {
        operationDetail = `Temperature ${temp.toFixed(1)}°C within ${min}–${max}°C`;
      }
      if (latest.COOLING && latest.COOLING.value === 0 && temp !== undefined && temp > max) {
        operationScore = clamp(operationScore - 25);
        operationDetail += '; cooling unit reported off';
      }
      if (latest.DOOR && latest.DOOR.value === 1) {
        operationScore = clamp(operationScore - 35);
        operationDetail += '; door reported open';
      }
    } else {
      const motor = latest.MOTOR_TEMP?.value;
      const maxMotor = installation.thresholds?.maxMotorTempC ?? 85;
      const flow = latest.FLOW?.value;
      const pumpOn = latest.PUMP_STATUS?.value === 1 || (flow ?? 0) > 0;
      const solar = latest.SOLAR_POWER?.value ?? 0;
      if (motor === undefined) {
        operationScore = 55;
        operationDetail = 'Motor temperature telemetry unavailable';
      } else if (motor > maxMotor) {
        operationScore = clamp(100 - (motor - maxMotor) * 3);
        operationDetail = `Motor ${motor.toFixed(1)}°C above threshold ${maxMotor}°C`;
      } else {
        operationDetail = `Motor ${motor.toFixed(1)}°C within threshold`;
      }
      if (pumpOn && flow !== undefined && flow < (installation.thresholds?.minFlowLpm ?? 0)) {
        operationScore = clamp(operationScore - 25);
        operationDetail += '; flow below minimum while running';
      }
      if (!pumpOn && solar > 150) {
        operationScore = clamp(operationScore - 25);
        operationDetail += '; pump idle during daylight generation';
      }
    }

    const factors: Factor[] = [
      { key: 'sensors', label: 'Sensor availability', score: sensorScore, weight: 0.2, detail: `${onlineSensors}/${sensors.length} sensors online` },
      { key: 'battery', label: 'Battery condition', score: batteryScore, weight: 0.2, detail: batteryValue === undefined ? 'No battery telemetry' : `Battery at ${batteryScore}%` },
      { key: 'alerts', label: 'Fault burden', score: alertScore, weight: 0.3, detail: `${criticalOpen} critical, ${warningOpen} warning open; ${recentAlerts} alerts in 7 days` },
      { key: 'maintenance', label: 'Maintenance hygiene', score: maintenanceScore, weight: 0.15, detail: `${openMaintenance} open, ${overdueMaintenance} overdue` },
      { key: 'operation', label: 'Operating conditions', score: operationScore, weight: 0.15, detail: operationDetail },
    ];

    const score = clamp(factors.reduce((total, f) => total + f.score * f.weight, 0));
    const category = healthCategory(score);

    const suggestedActions: string[] = [];
    if (sensorScore < 80) suggestedActions.push('Restore sensor connectivity and verify communication status.');
    if (batteryScore < 40) suggestedActions.push('Inspect battery bank and charging circuit; schedule replacement if degraded.');
    if (criticalOpen > 0) suggestedActions.push('Resolve open critical faults before resuming normal operation.');
    if (overdueMaintenance > 0) suggestedActions.push('Complete overdue maintenance tasks.');
    if (installation.type === 'COLD_STORAGE' && operationScore < 80) suggestedActions.push('Check cooling unit, door seals and temperature set-point.');
    if (installation.type === 'WATER_PUMP' && operationScore < 80) suggestedActions.push('Inspect pump, motor cooling and flow path.');
    if (suggestedActions.length === 0) suggestedActions.push('Maintain the current preventive service schedule.');

    const summary =
      category === 'EXCELLENT'
        ? 'Equipment is operating reliably with no significant risk indicators.'
        : category === 'GOOD'
          ? 'Equipment is generally healthy with minor attention points.'
          : category === 'ATTENTION'
            ? 'Equipment requires attention to prevent degradation.'
            : 'Equipment is in a critical condition and requires immediate intervention.';

    const doc = await EquipmentHealthModel.create({
      installation: id,
      score,
      category,
      factors,
      summary,
      suggestedActions,
      calculatedAt: new Date(),
      source,
    });
    installation.lastHealthScore = score;
    await installation.save();
    lastComputed.set(installationId, Date.now());
    return {
      ...doc.toJSON(),
      previousScore: latestHealth?.score ?? null,
      disclaimer: 'Indicative software assessment, not certified equipment diagnostics.',
    };
  },

  async getLatest(installationId: string) {
    const health = await EquipmentHealthModel.findOne({ installation: installationId })
      .sort({ calculatedAt: -1 })
      .lean();
    return health;
  },

  async trend(installationId: string, days = 30) {
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    return EquipmentHealthModel.find({ installation: installationId, calculatedAt: { $gte: since } })
      .sort({ calculatedAt: 1 })
      .select('score category calculatedAt')
      .lean();
  },

  async maybeCompute(installationId: string, minIntervalMs = 5 * 60 * 1000) {
    const last = lastComputed.get(installationId) ?? 0;
    if (Date.now() - last < minIntervalMs) return null;
    try {
      return await this.compute(installationId, 'AUTO');
    } catch (error) {
      console.error('[health] compute failed', error);
      return null;
    }
  },
};
