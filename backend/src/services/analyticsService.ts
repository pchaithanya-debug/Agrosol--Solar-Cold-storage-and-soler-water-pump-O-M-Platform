import { Types } from 'mongoose';
import { InstallationModel } from '../models/Installation';
import { SensorModel } from '../models/Sensor';
import { SensorReadingModel } from '../models/SensorReading';
import { AlertModel } from '../models/Alert';
import { MaintenanceRequestModel } from '../models/MaintenanceRequest';
import { LoanApplicationModel } from '../models/LoanApplication';
import { PaymentModel } from '../models/Payment';
import { RepaymentScheduleModel } from '../models/RepaymentSchedule';
import { SubsidyModel } from '../models/Subsidy';
import { UserModel } from '../models/User';
import { forbidden } from '../utils/AppError';
import type { UserRole } from '../constants';
import { installationService, type Actor } from './installationService';

const IST_OFFSET_MS = 330 * 60 * 1000;

type Granularity = 'hour' | 'day' | 'week' | 'month';

function shifted(date: Date): Date {
  return new Date(date.getTime() + IST_OFFSET_MS);
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function bucketKey(date: Date, granularity: Granularity): string {
  const local = shifted(date);
  const y = local.getUTCFullYear();
  const m = pad(local.getUTCMonth() + 1);
  const d = pad(local.getUTCDate());
  if (granularity === 'month') return `${y}-${m}`;
  if (granularity === 'day') return `${y}-${m}-${d}`;
  if (granularity === 'hour') return `${y}-${m}-${d}T${pad(local.getUTCHours())}:00`;
  const monday = new Date(local.getTime());
  const day = (local.getUTCDay() + 6) % 7;
  monday.setUTCDate(local.getUTCDate() - day);
  return `${monday.getUTCFullYear()}-${pad(monday.getUTCMonth() + 1)}-${pad(monday.getUTCDate())}`;
}

function startOfToday(): Date {
  const local = shifted(new Date());
  const midnightLocal = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  return new Date(midnightLocal - IST_OFFSET_MS);
}

export function resolveRange(query: Record<string, unknown>): { from: Date; to: Date; granularity: Granularity } {
  const now = new Date();
  const preset = String(query.range ?? '7d');
  const days: Record<string, number> = { '24h': 1, '7d': 7, '30d': 30, '90d': 90, '365d': 365 };
  const presetGranularity: Record<string, Granularity> = { '24h': 'hour', '7d': 'day', '30d': 'day', '90d': 'week', '365d': 'month' };
  let from: Date;
  let to = now;
  let granularity: Granularity = presetGranularity[preset] ?? 'day';
  if (query.from || query.to) {
    from = query.from ? new Date(String(query.from)) : new Date(now.getTime() - 7 * 86400000);
    to = query.to ? new Date(String(query.to)) : now;
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      throw new Error('Invalid date range');
    }
  } else {
    from = new Date(now.getTime() - (days[preset] ?? 7) * 86400000);
  }
  if (query.bucket && ['hour', 'day', 'week', 'month'].includes(String(query.bucket))) {
    granularity = query.bucket as Granularity;
  }
  if (from.getTime() > to.getTime()) [from, to] = [to, from];
  const maxSpan = 366 * 86400000;
  if (to.getTime() - from.getTime() > maxSpan) from = new Date(to.getTime() - maxSpan);
  return { from, to, granularity };
}

async function scopedInstallationIds(actor: Actor): Promise<string[]> {
  const scope = await installationService.scopeFilter(actor);
  const rows = await InstallationModel.find(scope).select('_id').lean();
  return rows.map((row) => String(row._id));
}

interface UsageBucket {
  bucket: string;
  energyKwh: number;
  waterLitres: number;
  peakSolarKw: number;
}

async function computeUsage(
  installationIds: string[],
  from: Date,
  to: Date,
  granularity: Granularity,
): Promise<{ totals: { energyKwh: number; waterLitres: number; peakSolarKw: number }; buckets: UsageBucket[]; sampleCount: number }> {
  const totals = { energyKwh: 0, waterLitres: 0, peakSolarKw: 0 };
  if (installationIds.length === 0) return { totals, buckets: [], sampleCount: 0 };

  const ids = installationIds.map((id) => new Types.ObjectId(id));
  const readings = await SensorReadingModel.find({
    installation: { $in: ids },
    sensorType: { $in: ['SOLAR_POWER', 'FLOW'] },
    recordedAt: { $gte: from, $lte: to },
  })
    .select('installation sensorType value recordedAt')
    .sort({ installation: 1, recordedAt: 1 })
    .lean()
    .limit(500000);

  const bucketMap = new Map<string, UsageBucket>();
  const previous = new Map<string, { value: number; at: number }>();
  let count = 0;

  for (const reading of readings) {
    count += 1;
    const key = `${String(reading.installation)}:${reading.sensorType}`;
    const at = new Date(reading.recordedAt).getTime();
    const prev = previous.get(key);
    if (prev) {
      const dtMinutes = Math.min(Math.max((at - prev.at) / 60000, 0), 30);
      if (dtMinutes > 0) {
        const bucket = bucketKey(new Date(reading.recordedAt), granularity);
        const entry = bucketMap.get(bucket) ?? { bucket, energyKwh: 0, waterLitres: 0, peakSolarKw: 0 };
        if (reading.sensorType === 'SOLAR_POWER') {
          const kwh = (prev.value / 1000) * (dtMinutes / 60);
          entry.energyKwh += kwh;
          totals.energyKwh += kwh;
          if (reading.value > totals.peakSolarKw) totals.peakSolarKw = reading.value;
          if (reading.value / 1000 > entry.peakSolarKw) entry.peakSolarKw = reading.value / 1000;
        } else if (reading.sensorType === 'FLOW') {
          const litres = prev.value * dtMinutes;
          entry.waterLitres += litres;
          totals.waterLitres += litres;
        }
        bucketMap.set(bucket, entry);
      }
    }
    previous.set(key, { value: Number(reading.value ?? 0), at });
  }

  const buckets = Array.from(bucketMap.values())
    .sort((a, b) => a.bucket.localeCompare(b.bucket))
    .map((bucket) => ({
      bucket: bucket.bucket,
      energyKwh: Math.round(bucket.energyKwh * 100) / 100,
      waterLitres: Math.round(bucket.waterLitres * 10) / 10,
      peakSolarKw: Math.round(bucket.peakSolarKw * 100) / 100,
    }));

  return {
    totals: {
      energyKwh: Math.round(totals.energyKwh * 100) / 100,
      waterLitres: Math.round(totals.waterLitres * 10) / 10,
      peakSolarKw: Math.round(totals.peakSolarKw * 10) / 10,
    },
    buckets,
    sampleCount: count,
  };
}

async function financeSummary(actor: Actor, installationIds: string[]) {
  if (actor.role === 'TECHNICIAN') return null;
  const loanFilter: Record<string, unknown> = {};
  if (actor.role === 'FARMER') loanFilter.farmer = new Types.ObjectId(actor.id);
  else if (installationIds.length > 0) loanFilter.installation = { $in: installationIds.map((id) => new Types.ObjectId(id)) };
  else if (actor.role !== 'SUPER_ADMIN' && actor.role !== 'FINANCE') loanFilter.installation = { $in: [] };

  const [statusAgg, totals, monthStart, schedule, subsidy] = await Promise.all([
    LoanApplicationModel.aggregate([
      { $match: loanFilter },
      { $group: { _id: '$status', count: { $sum: 1 }, requested: { $sum: '$requestedAmountPaise' } } },
    ]),
    LoanApplicationModel.aggregate([
      { $match: { ...loanFilter, status: 'APPROVED' } },
      {
        $group: {
          _id: null,
          approved: { $sum: '$approvedAmountPaise' },
          outstanding: { $sum: '$outstandingBalancePaise' },
          payable: { $sum: '$totalPayablePaise' },
          count: { $sum: 1 },
        },
      },
    ]),
    (() => {
      const local = shifted(new Date());
      const start = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - IST_OFFSET_MS;
      return new Date(start);
    })(),
    RepaymentScheduleModel.aggregate([
      {
        $lookup: {
          from: 'loanapplications',
          localField: 'loan',
          foreignField: '_id',
          as: 'loanDoc',
        },
      },
      { $unwind: '$loanDoc' },
      { $match: { ...Object.fromEntries(Object.entries(loanFilter).map(([k, v]) => [`loanDoc.${k}`, v])) } },
      { $unwind: '$instalments' },
      { $match: { 'instalments.dueDate': { $lt: new Date() }, 'instalments.status': { $ne: 'PAID' } } },
      {
        $group: {
          _id: null,
          overdueCount: { $sum: 1 },
          overduePaise: { $sum: { $subtract: ['$instalments.totalPaise', { $ifNull: ['$instalments.paidPaise', 0] }] } },
        },
      },
    ]),
    SubsidyModel.aggregate([
      { $match: { ...(actor.role === 'FARMER' ? { farmer: new Types.ObjectId(actor.id) } : {}) } },
      { $group: { _id: null, total: { $sum: '$amountPaise' }, count: { $sum: 1 } } },
    ]),
  ]);

  const loanIds = await LoanApplicationModel.find(loanFilter).distinct('_id');
  const collections = await PaymentModel.aggregate([
    { $match: { loan: { $in: loanIds }, paidAt: { $gte: monthStart } } },
    { $group: { _id: null, total: { $sum: '$amountPaise' }, count: { $sum: 1 } } },
  ]);

  const statuses = Object.fromEntries(statusAgg.map((row) => [row._id, row.count]));
  return {
    loans: {
      total: statusAgg.reduce((sum, row) => sum + row.count, 0),
      submitted: statuses.SUBMITTED ?? 0,
      underReview: statuses.UNDER_REVIEW ?? 0,
      approved: statuses.APPROVED ?? 0,
      rejected: statuses.REJECTED ?? 0,
    },
    approvedTotalPaise: totals[0]?.approved ?? 0,
    outstandingPaise: totals[0]?.outstanding ?? 0,
    collectionsThisMonthPaise: collections[0]?.total ?? 0,
    paymentsThisMonth: collections[0]?.count ?? 0,
    overdueInstalments: schedule[0]?.overdueCount ?? 0,
    overduePaise: schedule[0]?.overduePaise ?? 0,
    subsidyPaise: subsidy[0]?.total ?? 0,
    subsidyCount: subsidy[0]?.count ?? 0,
  };
}

export const analyticsService = {
  async dashboard(actor: Actor) {
    const ids = await scopedInstallationIds(actor);
    const generatedAt = new Date().toISOString();
    if (ids.length === 0) {
      return {
        generatedAt,
        kpis: {
          installations: 0,
          activeInstallations: 0,
          energyTodayKwh: 0,
          waterTodayLitres: 0,
          currentSolarKw: 0,
          batteryAvg: null,
          openAlerts: 0,
          criticalAlerts: 0,
          openMaintenance: 0,
          overdueMaintenance: 0,
          avgHealth: null,
        },
        installations: [],
        byStatus: {},
        alertBreakdown: { WARNING: 0, CRITICAL: 0 },
        maintenanceBreakdown: {},
        usageToday: [],
        recentAlerts: [],
        upcomingMaintenance: [],
        finance: await financeSummary(actor, ids),
        users: null,
      };
    }

    const objectIds = ids.map((id) => new Types.ObjectId(id));
    const now = new Date();

    const [installations, alertStatusAgg, alertSeverityAgg, maintenanceAgg, overdueCount, sensors, usage, recentAlerts, upcoming] =
      await Promise.all([
        InstallationModel.find({ _id: { $in: objectIds } })
          .select('code name type operationalStatus location lastHealthScore capacityKwp')
          .lean(),
        AlertModel.aggregate([
          { $match: { installation: { $in: objectIds }, status: { $in: ['OPEN', 'ACKNOWLEDGED'] } } },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        AlertModel.aggregate([
          { $match: { installation: { $in: objectIds }, status: { $in: ['OPEN', 'ACKNOWLEDGED'] } } },
          { $group: { _id: '$severity', count: { $sum: 1 } } },
        ]),
        MaintenanceRequestModel.aggregate([
          {
            $match: {
              installation: { $in: objectIds },
              status: { $in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS'] },
            },
          },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        MaintenanceRequestModel.countDocuments({
          installation: { $in: objectIds },
          status: { $in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS'] },
          dueDate: { $lt: now },
        }),
        SensorModel.find({ installation: { $in: objectIds } })
          .select('installation type lastValue unit status lastSeenAt')
          .lean(),
        computeUsage(ids, startOfToday(), now, 'hour'),
        AlertModel.find({ installation: { $in: objectIds }, status: { $ne: 'RESOLVED' } })
          .sort({ severity: -1, lastSeenAt: -1 })
          .limit(6)
          .populate('installation', 'code name')
          .lean(),
        MaintenanceRequestModel.find({
          installation: { $in: objectIds },
          status: { $in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS'] },
        })
          .sort({ dueDate: 1, priority: -1 })
          .limit(5)
          .populate('installation', 'code name')
          .lean(),
      ]);

    const byStatus: Record<string, number> = {};
    for (const installation of installations) {
      byStatus[installation.operationalStatus] = (byStatus[installation.operationalStatus] ?? 0) + 1;
    }

    const latestByInstallation = new Map<string, Record<string, { value: number | null; unit?: string; status: string }>>();
    for (const sensor of sensors) {
      const key = String(sensor.installation);
      const entry = latestByInstallation.get(key) ?? {};
      entry[sensor.type] = { value: sensor.lastValue ?? null, unit: sensor.unit, status: sensor.status };
      latestByInstallation.set(key, entry);
    }

    const alertCounts = Object.fromEntries(alertStatusAgg.map((row) => [row._id, row.count]));
    const severityCounts = Object.fromEntries(alertSeverityAgg.map((row) => [row._id, row.count]));
    const maintenanceCounts = Object.fromEntries(maintenanceAgg.map((row) => [row._id, row.count]));

    const openAlerts = (alertCounts.OPEN ?? 0) + (alertCounts.ACKNOWLEDGED ?? 0);
    const openMaintenance = (maintenanceCounts.OPEN ?? 0) + (maintenanceCounts.ASSIGNED ?? 0) + (maintenanceCounts.IN_PROGRESS ?? 0);

    const batteries = sensors.filter((s) => s.type === 'BATTERY' && s.lastValue !== null && s.lastValue !== undefined).map((s) => Number(s.lastValue));
    const batteryAvg = batteries.length ? Math.round((batteries.reduce((a, b) => a + b, 0) / batteries.length) * 10) / 10 : null;
    const healthScores = installations.map((i) => i.lastHealthScore).filter((v): v is number => typeof v === 'number');
    const avgHealth = healthScores.length ? Math.round(healthScores.reduce((a, b) => a + b, 0) / healthScores.length) : null;
    const currentSolarKw =
      Math.round(
        (sensors
          .filter((s) => s.type === 'SOLAR_POWER')
          .reduce((sum, s) => sum + Number(s.lastValue ?? 0), 0) /
          1000) *
          10,
      ) / 10;

    const topAlertsByInstallation = new Map<string, number>();
    for (const alert of recentAlerts) {
      const key = String((alert.installation as unknown as { _id?: string })?._id ?? alert.installation);
      topAlertsByInstallation.set(key, (topAlertsByInstallation.get(key) ?? 0) + 1);
    }

    const installationCards = installations
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, 12)
      .map((installation) => {
        const latest = latestByInstallation.get(String(installation._id)) ?? {};
        return {
          id: String(installation._id),
          code: installation.code,
          name: installation.name,
          type: installation.type,
          status: installation.operationalStatus,
          location: installation.location,
          capacityKwp: installation.capacityKwp,
          healthScore: installation.lastHealthScore ?? null,
          temperature: latest.TEMPERATURE?.value ?? null,
          battery: latest.BATTERY?.value ?? null,
          solarPowerW: latest.SOLAR_POWER?.value ?? null,
          flowLpm: latest.FLOW?.value ?? null,
          activeAlerts: topAlertsByInstallation.get(String(installation._id)) ?? 0,
        };
      });

    const users =
      actor.role === 'SUPER_ADMIN'
        ? Object.fromEntries(
            (
              await UserModel.aggregate([
                { $match: { active: true } },
                { $group: { _id: '$role', count: { $sum: 1 } } },
              ])
            ).map((row) => [row._id, row.count]),
          )
        : null;

    return {
      generatedAt,
      kpis: {
        installations: installations.length,
        activeInstallations: installations.filter((i) => i.operationalStatus !== 'INACTIVE').length,
        energyTodayKwh: usage.totals.energyKwh,
        waterTodayLitres: usage.totals.waterLitres,
        currentSolarKw,
        batteryAvg,
        openAlerts,
        criticalAlerts: severityCounts.CRITICAL ?? 0,
        openMaintenance,
        overdueMaintenance: overdueCount,
        avgHealth,
        peakSolarKwToday: usage.totals.peakSolarKw,
      },
      installations: installationCards,
      byStatus,
      alertBreakdown: { WARNING: severityCounts.WARNING ?? 0, CRITICAL: severityCounts.CRITICAL ?? 0 },
      maintenanceBreakdown: maintenanceCounts,
      usageToday: usage.buckets,
      recentAlerts,
      upcomingMaintenance: upcoming,
      finance: await financeSummary(actor, ids),
      users,
    };
  },

  async energy(actor: Actor, query: Record<string, unknown>) {
    const ids = await scopedInstallationIds(actor);
    if (query.installationId) {
      const installation = await installationService.assertRead(actor, String(query.installationId));
      ids.splice(0, ids.length, String(installation._id));
    }
    const { from, to, granularity } = resolveRange(query);
    const usage = await computeUsage(ids, from, to, granularity);
    const typeRows = await InstallationModel.find({ _id: { $in: ids.map((id) => new Types.ObjectId(id)) } })
      .select('type')
      .lean();
    const coldCount = typeRows.filter((row) => row.type === 'COLD_STORAGE').length;
    return {
      from,
      to,
      granularity,
      totals: usage.totals,
      buckets: usage.buckets,
      installations: ids.length,
      byType: { coldStorage: coldCount, waterPump: typeRows.length - coldCount },
    };
  },

  async water(actor: Actor, query: Record<string, unknown>) {
    const ids = await scopedInstallationIds(actor);
    if (query.installationId) {
      const installation = await installationService.assertRead(actor, String(query.installationId));
      ids.splice(0, ids.length, String(installation._id));
    }
    const { from, to, granularity } = resolveRange(query);
    const usage = await computeUsage(ids, from, to, granularity);
    return {
      from,
      to,
      granularity,
      totals: usage.totals,
      buckets: usage.buckets.map((bucket) => ({ bucket: bucket.bucket, waterLitres: bucket.waterLitres })),
      installations: ids.length,
    };
  },

  async maintenance(actor: Actor, query: Record<string, unknown>) {
    if (!['SUPER_ADMIN', 'OWNER', 'TECHNICIAN', 'FINANCE'].includes(actor.role)) throw forbidden('Not available for your role');
    const ids = await scopedInstallationIds(actor);
    const objectIds = ids.map((id) => new Types.ObjectId(id));
    const { from, to } = resolveRange({ range: query.range ?? '90d', from: query.from, to: query.to });
    const match = { installation: { $in: objectIds }, createdAt: { $gte: from, $lte: to } };
    const [statusAgg, priorityAgg, resolutionAgg, trendAgg, technicianAgg] = await Promise.all([
      MaintenanceRequestModel.aggregate([{ $match: { installation: { $in: objectIds } } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      MaintenanceRequestModel.aggregate([{ $match: match }, { $group: { _id: '$priority', count: { $sum: 1 } } }]),
      MaintenanceRequestModel.aggregate([
        { $match: { ...match, resolvedAt: { $ne: null } } },
        {
          $group: {
            _id: null,
            avgHours: { $avg: { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 3600000] } },
            count: { $sum: 1 },
          },
        },
      ]),
      MaintenanceRequestModel.aggregate([
        { $match: match },
        {
          $group: {
            _id: { $dateToString: { date: '$createdAt', format: '%Y-%m', timezone: 'Asia/Kolkata' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      MaintenanceRequestModel.aggregate([
        { $match: { installation: { $in: objectIds }, assignedTechnician: { $ne: null } } },
        {
          $group: {
            _id: '$assignedTechnician',
            assigned: { $sum: 1 },
            resolved: { $sum: { $cond: [{ $in: ['$status', ['RESOLVED', 'CLOSED']] }, 1, 0] } },
          },
        },
        { $sort: { resolved: -1 } },
        { $limit: 10 },
      ]),
    ]);
    const technicianIds = technicianAgg.map((row) => row._id);
    const technicians = await UserModel.find({ _id: { $in: technicianIds } }).select('name email').lean();
    const nameById = new Map(technicians.map((t) => [String(t._id), t.name]));
    return {
      from,
      to,
      byStatus: Object.fromEntries(statusAgg.map((row) => [row._id, row.count])),
      byPriority: Object.fromEntries(priorityAgg.map((row) => [row._id, row.count])),
      avgResolutionHours: resolutionAgg[0]?.avgHours ? Math.round(resolutionAgg[0].avgHours * 10) / 10 : null,
      resolvedCount: resolutionAgg[0]?.count ?? 0,
      trend: trendAgg.map((row) => ({ month: row._id, count: row.count })),
      technicians: technicianAgg.map((row) => ({
        technicianId: String(row._id),
        name: nameById.get(String(row._id)) ?? 'Unknown',
        assigned: row.assigned,
        resolved: row.resolved,
      })),
    };
  },

  async finance(actor: Actor, query: Record<string, unknown>) {
    if (!['SUPER_ADMIN', 'FINANCE', 'OWNER', 'FARMER'].includes(actor.role)) throw forbidden('Not available for your role');
    const ids = await scopedInstallationIds(actor);
    const summary = await financeSummary(actor, ids);
    const loanFilter: Record<string, unknown> = {};
    if (actor.role === 'FARMER') loanFilter.farmer = new Types.ObjectId(actor.id);
    else loanFilter.installation = { $in: ids.map((id) => new Types.ObjectId(id)) };
    const loanIds = await LoanApplicationModel.find(loanFilter).distinct('_id');
    const months = Math.min(Number(query.months ?? 12), 24);
    const from = new Date(Date.now() - months * 30 * 86400000);
    const [collectionsAgg, methodAgg, planAgg] = await Promise.all([
      PaymentModel.aggregate([
        { $match: { loan: { $in: loanIds }, paidAt: { $gte: from } } },
        {
          $group: {
            _id: { $dateToString: { date: '$paidAt', format: '%Y-%m', timezone: 'Asia/Kolkata' } },
            amountPaise: { $sum: '$amountPaise' },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      PaymentModel.aggregate([
        { $match: { loan: { $in: loanIds } } },
        { $group: { _id: '$method', count: { $sum: 1 }, amountPaise: { $sum: '$amountPaise' } } },
      ]),
      LoanApplicationModel.aggregate([
        { $match: { ...loanFilter, status: 'APPROVED' } },
        { $group: { _id: '$plan', count: { $sum: 1 }, approvedPaise: { $sum: '$approvedAmountPaise' } } },
        { $lookup: { from: 'financingplans', localField: '_id', foreignField: '_id', as: 'plan' } },
        { $unwind: { path: '$plan', preserveNullAndEmptyArrays: true } },
        { $project: { planName: '$plan.name', count: 1, approvedPaise: 1 } },
      ]),
    ]);
    return {
      summary,
      collections: collectionsAgg.map((row) => ({ month: row._id, amountPaise: row.amountPaise, count: row.count })),
      byMethod: Object.fromEntries(methodAgg.map((row) => [row._id, { count: row.count, amountPaise: row.amountPaise }])),
      byPlan: planAgg.map((row) => ({ plan: row.planName ?? 'Unknown', count: row.count, approvedPaise: row.approvedPaise })),
    };
  },

  async installations(actor: Actor, query: Record<string, unknown>) {
    const ids = await scopedInstallationIds(actor);
    const { from, to } = resolveRange(query);
    const objectIds = ids.map((id) => new Types.ObjectId(id));
    const [installations, readings, alertAgg, maintenanceAgg] = await Promise.all([
      InstallationModel.find({ _id: { $in: objectIds } })
        .select('code name type capacityKwp operationalStatus lastHealthScore location waterPump.totalOperatingHours waterPump.totalWaterPumpedLitres')
        .lean(),
      computeUsage(ids, from, to, 'day'),
      AlertModel.aggregate([
        { $match: { installation: { $in: objectIds }, status: { $ne: 'RESOLVED' } } },
        { $group: { _id: '$installation', count: { $sum: 1 } } },
      ]),
      MaintenanceRequestModel.aggregate([
        { $match: { installation: { $in: objectIds }, status: { $in: ['OPEN', 'ASSIGNED', 'IN_PROGRESS'] } } },
        { $group: { _id: '$installation', count: { $sum: 1 } } },
      ]),
    ]);
    const alertMap = new Map(alertAgg.map((row) => [String(row._id), row.count]));
    const maintenanceMap = new Map(maintenanceAgg.map((row) => [String(row._id), row.count]));
    return {
      from,
      to,
      items: installations.map((installation) => ({
        id: String(installation._id),
        code: installation.code,
        name: installation.name,
        type: installation.type,
        capacityKwp: installation.capacityKwp,
        status: installation.operationalStatus,
        healthScore: installation.lastHealthScore ?? null,
        location: installation.location,
        totalOperatingHours: installation.waterPump?.totalOperatingHours ?? null,
        totalWaterLitres: installation.waterPump?.totalWaterPumpedLitres ?? null,
        activeAlerts: alertMap.get(String(installation._id)) ?? 0,
        openMaintenance: maintenanceMap.get(String(installation._id)) ?? 0,
      })),
      aggregateUsage: readings.totals,
    };
  },
};

export function roleCanViewFinance(role: UserRole): boolean {
  return role !== 'TECHNICIAN';
}
