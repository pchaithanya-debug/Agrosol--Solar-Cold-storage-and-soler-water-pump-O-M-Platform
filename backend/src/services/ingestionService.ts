import { SensorModel } from '../models/Sensor';
import { SensorReadingModel } from '../models/SensorReading';
import { InstallationModel } from '../models/Installation';
import { SensorModel as Sensor } from '../models/Sensor';
import { SENSOR_TYPES, SENSOR_UNITS, type SensorType } from '../constants';
import { AppError } from '../utils/AppError';
import { sensorService, type LatestReading } from './sensorService';
import { faultEngine, type Snapshot } from './faultEngine';
import { healthService } from './healthService';
import { emitToInstallation } from './realtime';

export interface IncomingReading {
  sensorType: SensorType;
  value: number;
  unit?: string;
  recordedAt?: Date | string;
  meta?: Record<string, unknown>;
}

const VALID_TYPES = new Set<string>(SENSOR_TYPES);

export const ingestionService = {
  async ingest(
    installationId: string,
    readings: IncomingReading[],
    options: { source: 'SIMULATED' | 'HARDWARE'; scenario?: string },
  ): Promise<{ inserted: number; alertsCreated: number; status: string }> {
    const installation = await InstallationModel.findById(installationId);
    if (!installation) throw new AppError(404, 'INSTALLATION_NOT_FOUND', 'Installation not found');
    if (!installation.active) return { inserted: 0, alertsCreated: 0, status: 'INACTIVE' };

    const now = new Date();
    const normalized = readings
      .filter(
        (reading) =>
          VALID_TYPES.has(reading.sensorType) &&
          typeof reading.value === 'number' &&
          Number.isFinite(reading.value),
      )
      .map((reading) => {
        let recordedAt = reading.recordedAt ? new Date(reading.recordedAt) : now;
        if (Number.isNaN(recordedAt.getTime())) recordedAt = now;
        if (recordedAt.getTime() > now.getTime() + 2 * 60 * 1000) recordedAt = now;
        return {
          sensorType: reading.sensorType,
          value: reading.value,
          unit: reading.unit ?? SENSOR_UNITS[reading.sensorType] ?? '',
          recordedAt,
          meta: reading.meta,
        };
      });

    if (normalized.length === 0) return { inserted: 0, alertsCreated: 0, status: installation.operationalStatus };

    const latestBefore = await sensorService.latestMap(installationId);
    const sensors = await SensorModel.find({ installation: installationId }).lean();
    const sensorByType = new Map(sensors.map((sensor) => [sensor.type, sensor]));

    const readingTime = new Date(Math.max(...normalized.map((r) => r.recordedAt.getTime())));

    if (installation.type === 'WATER_PUMP' && installation.waterPump) {
      const flowReading = normalized.find((r) => r.sensorType === 'FLOW');
      const pumpReading = normalized.find((r) => r.sensorType === 'PUMP_STATUS');
      if (flowReading) {
        const previousFlow = await SensorReadingModel.findOne({
          installation: installation._id,
          sensorType: 'FLOW',
        })
          .sort({ recordedAt: -1 })
          .select('recordedAt')
          .lean();
        let elapsedMinutes = 0;
        if (previousFlow?.recordedAt) {
          elapsedMinutes = Math.min(Math.max((readingTime.getTime() - new Date(previousFlow.recordedAt).getTime()) / 60000, 0), 10);
        }
        const pumpOn = pumpReading?.value === 1 || flowReading.value > 0;
        const litres = Math.max(0, flowReading.value) * elapsedMinutes;
        const hours = pumpOn ? elapsedMinutes / 60 : 0;
        if (litres > 0 || hours > 0) {
          await InstallationModel.updateOne(
            { _id: installation._id },
            {
              $inc: {
                'waterPump.totalWaterPumpedLitres': Math.round(litres * 100) / 100,
                'waterPump.totalOperatingHours': Math.round(hours * 10000) / 10000,
              },
            },
          );
        }
      }
    }

    const docs = normalized.map((reading) => ({
      installation: installation._id,
      sensor: sensorByType.get(reading.sensorType)?._id,
      sensorType: reading.sensorType,
      value: reading.value,
      unit: reading.unit,
      source: options.source,
      recordedAt: reading.recordedAt,
      simulated: options.source === 'SIMULATED',
      scenario: options.scenario,
      meta: reading.meta,
    }));
    await SensorReadingModel.insertMany(docs, { ordered: false });

    await SensorModel.bulkWrite(
      normalized.map((reading) => ({
        updateOne: {
          filter: { installation: installation._id, type: reading.sensorType },
          update: {
            $set: {
              lastValue: reading.value,
              lastSeenAt: reading.recordedAt,
              status: 'ONLINE',
              source: options.source,
              unit: reading.unit,
            },
            $setOnInsert: {
              installation: installation._id,
              type: reading.sensorType,
              code: `${installation.code}-${reading.sensorType}`,
            },
          },
          upsert: true,
        },
      })),
    );

    const values: Partial<Record<SensorType, number>> = {};
    const previousValues: Partial<Record<SensorType, number>> = {};
    let previousAt: Date | undefined;
    for (const [type, latest] of Object.entries(latestBefore) as Array<[SensorType, LatestReading]>) {
      previousValues[type] = latest.value;
      values[type] = latest.value;
      if (!previousAt || new Date(latest.recordedAt).getTime() > previousAt.getTime()) {
        previousAt = new Date(latest.recordedAt);
      }
    }
    for (const reading of normalized) {
      values[reading.sensorType] = reading.value;
    }

    const snapshot: Snapshot = {
      values,
      recordedAt: readingTime,
      previousValues,
      previousRecordedAt: previousAt,
    };

    const faultResult = await faultEngine.evaluate(installation, snapshot);
    await faultEngine.evaluateSensorSilence(installationId).catch(() => undefined);
    await healthService.maybeCompute(installationId, 2 * 60 * 1000);

    const fresh = await InstallationModel.findById(installationId).select('operationalStatus').lean();
    const payload = {
      installationId,
      readings: normalized.map((r) => ({
        sensorType: r.sensorType,
        value: r.value,
        unit: r.unit,
        recordedAt: r.recordedAt.toISOString(),
        source: options.source,
        simulated: options.source === 'SIMULATED',
      })),
      values,
      at: new Date().toISOString(),
      status: fresh?.operationalStatus ?? installation.operationalStatus,
      simulated: options.source === 'SIMULATED',
    };
    emitToInstallation(installationId, 'readings:new', payload);

    return {
      inserted: docs.length,
      alertsCreated: faultResult.created,
      status: fresh?.operationalStatus ?? installation.operationalStatus,
    };
  },
};
