import { Types, type AnyBulkWriteOperation } from 'mongoose';
import { SensorModel, type Sensor } from '../models/Sensor';
import { SensorReadingModel } from '../models/SensorReading';
import { SENSORS_BY_TYPE, SENSOR_UNITS, type InstallationType, type SensorType } from '../constants';

export interface LatestReading {
  sensorType: SensorType;
  value: number;
  unit: string;
  recordedAt: Date;
  source: 'SIMULATED' | 'HARDWARE';
  simulated: boolean;
}

export const sensorService = {
  async provisionSensors(installation: { id?: string; _id?: unknown; code: string; type: InstallationType }) {
    const installationId = installation.id ?? String(installation._id ?? '');
    if (!installationId) throw new Error('Installation id is required to provision sensors');
    const types = SENSORS_BY_TYPE[installation.type];
    const operations: AnyBulkWriteOperation<Sensor>[] = types.map((type) => ({
      updateOne: {
        filter: { installation: new Types.ObjectId(installationId), type },
        update: {
          $setOnInsert: {
            installation: new Types.ObjectId(installationId),
            type,
            code: `${installation.code}-${type}`,
            unit: SENSOR_UNITS[type],
            status: 'ONLINE' as const,
            source: 'SIMULATED' as const,
          },
        },
        upsert: true,
      },
    }));
    await SensorModel.bulkWrite(operations);
  },

  async list(installationId: string) {
    return SensorModel.find({ installation: installationId }).sort({ type: 1 });
  },

  async latestByType(installationId: string): Promise<LatestReading[]> {
    const rows = await SensorReadingModel.aggregate([
      { $match: { installation: new Types.ObjectId(installationId) } },
      { $sort: { recordedAt: -1 } },
      {
        $group: {
          _id: '$sensorType',
          value: { $first: '$value' },
          unit: { $first: '$unit' },
          recordedAt: { $first: '$recordedAt' },
          source: { $first: '$source' },
          simulated: { $first: '$simulated' },
        },
      },
      {
        $project: {
          _id: 0,
          sensorType: '$_id',
          value: 1,
          unit: 1,
          recordedAt: 1,
          source: 1,
          simulated: 1,
        },
      },
    ]);
    return rows as LatestReading[];
  },

  async latestMap(installationId: string): Promise<Record<string, LatestReading>> {
    const rows = await this.latestByType(installationId);
    return rows.reduce<Record<string, LatestReading>>((acc, row) => {
      acc[row.sensorType] = row;
      return acc;
    }, {});
  },

  async history(
    installationId: string,
    options: { sensorType?: string; from?: string; to?: string; limit?: number; bucket?: 'raw' | 'hour' | 'day' },
  ) {
    const match: Record<string, unknown> = { installation: new Types.ObjectId(installationId) };
    if (options.sensorType) {
      const types = options.sensorType.split(',').map((t) => t.trim()).filter(Boolean);
      match.sensorType = types.length === 1 ? types[0] : { $in: types };
    }
    if (options.from || options.to) {
      const range: Record<string, Date> = {};
      if (options.from) {
        const d = new Date(options.from);
        if (!Number.isNaN(d.getTime())) range.$gte = d;
      }
      if (options.to) {
        const d = new Date(options.to);
        if (!Number.isNaN(d.getTime())) range.$lte = d;
      }
      match.recordedAt = range;
    }

    const bucket = options.bucket ?? 'raw';
    const limit = Math.min(options.limit ?? 400, 5000);

    if (bucket !== 'raw') {
      const unit = bucket === 'hour' ? 'hour' : 'day';
      const rows = await SensorReadingModel.aggregate([
        { $match: match },
        { $sort: { recordedAt: 1 } },
        {
          $group: {
            _id: {
              sensorType: '$sensorType',
              bucket: { $dateTrunc: { date: '$recordedAt', unit } },
            },
            value: { $avg: '$value' },
            min: { $min: '$value' },
            max: { $max: '$value' },
          },
        },
        { $sort: { '_id.bucket': 1 } },
        {
          $project: {
            _id: 0,
            sensorType: '$_id.sensorType',
            recordedAt: '$_id.bucket',
            value: { $round: ['$value', 2] },
            min: { $round: ['$min', 2] },
            max: { $round: ['$max', 2] },
          },
        },
      ]);
      return rows;
    }

    const rows = await SensorReadingModel.find(match).sort({ recordedAt: -1 }).limit(limit).lean();
    return rows
      .map((r) => ({
        sensorType: r.sensorType,
        value: r.value,
        unit: r.unit,
        recordedAt: r.recordedAt,
        simulated: r.simulated,
        source: r.source,
      }))
      .reverse();
  },

  async lastReadingAt(installationId: string): Promise<Date | null> {
    const reading = await SensorReadingModel.findOne({ installation: installationId })
      .sort({ recordedAt: -1 })
      .select('recordedAt')
      .lean();
    return reading?.recordedAt ?? null;
  },

  async markAllOffline(installationId: string) {
    await SensorModel.updateMany({ installation: installationId }, { $set: { status: 'OFFLINE' } });
  },

  async markOnline(installationId: string, types: SensorType[]) {
    await SensorModel.updateMany(
      { installation: installationId, type: { $in: types } },
      { $set: { status: 'ONLINE' } },
    );
  },
};
