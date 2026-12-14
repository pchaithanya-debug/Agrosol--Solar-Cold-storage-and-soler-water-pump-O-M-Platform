import type { Request } from 'express';
import { Types } from 'mongoose';
import { AlertModel } from '../models/Alert';
import { InstallationModel } from '../models/Installation';
import { AppError, forbidden, notFound } from '../utils/AppError';
import { parsePagination, parseSort } from '../utils/pagination';
import { buildPaginationMeta } from '../utils/response';
import { auditService } from './auditService';
import { emitToInstallation } from './realtime';
import { faultEngine } from './faultEngine';
import { installationService, type Actor } from './installationService';

async function scopedInstallationIds(actor: Actor): Promise<Types.ObjectId[]> {
  if (actor.role === 'SUPER_ADMIN' || actor.role === 'FINANCE') {
    return (await InstallationModel.find().distinct('_id')) as Types.ObjectId[];
  }
  const scope = await installationService.scopeFilter(actor);
  return (await InstallationModel.find(scope).distinct('_id')) as Types.ObjectId[];
}

async function loadAlertForActor(actor: Actor, id: string) {
  const alert = await AlertModel.findById(id);
  if (!alert) throw notFound('Alert not found');
  const installation = await InstallationModel.findById(alert.installation);
  if (!installation) throw notFound('Installation not found');
  if (!(await installationService.canRead(actor, installation))) {
    throw forbidden('You do not have access to this alert');
  }
  return { alert, installation };
}

export const alertsService = {
  async list(actor: Actor, query: Record<string, unknown>) {
    const { page, limit, skip } = parsePagination(query);
    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;
    if (query.severity) filter.severity = query.severity;
    if (query.ruleKey) filter.ruleKey = query.ruleKey;
    if (query.installation) {
      const installation = await installationService.assertRead(actor, String(query.installation));
      filter.installation = installation._id;
    } else if (!['SUPER_ADMIN', 'FINANCE'].includes(actor.role)) {
      filter.installation = { $in: await scopedInstallationIds(actor) };
    }
    if (query.from || query.to) {
      const range: Record<string, Date> = {};
      if (query.from) range.$gte = new Date(String(query.from));
      if (query.to) range.$lte = new Date(String(query.to));
      filter.firstSeenAt = range;
    }
    if (query.search) {
      const term = String(query.search).trim();
      filter.$or = [{ title: { $regex: term, $options: 'i' } }, { message: { $regex: term, $options: 'i' } }, { ruleKey: { $regex: term, $options: 'i' } }];
    }
    const sort = parseSort(query.sort, ['firstSeenAt', 'lastSeenAt', 'severity', 'status'], '-firstSeenAt');
    const [items, total, summary] = await Promise.all([
      AlertModel.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('installation', 'code name type location operationalStatus')
        .populate('acknowledgedBy', 'name')
        .populate('resolvedBy', 'name')
        .lean(),
      AlertModel.countDocuments(filter),
      AlertModel.aggregate([
        { $match: { ...filter, status: { $in: ['OPEN', 'ACKNOWLEDGED'] } } },
        { $group: { _id: '$severity', count: { $sum: 1 } } },
      ]),
    ]);
    const counts = Object.fromEntries(summary.map((row) => [row._id, row.count]));
    return {
      items,
      meta: buildPaginationMeta(page, limit, total),
      summary: { warning: counts.WARNING ?? 0, critical: counts.CRITICAL ?? 0, open: (counts.WARNING ?? 0) + (counts.CRITICAL ?? 0) },
    };
  },

  async getById(actor: Actor, id: string) {
    const { alert } = await loadAlertForActor(actor, id);
    await alert.populate([
      { path: 'installation', select: 'code name type location operationalStatus' },
      { path: 'acknowledgedBy', select: 'name' },
      { path: 'resolvedBy', select: 'name' },
    ]);
    return alert;
  },

  async acknowledge(actor: Actor, id: string, note?: string, req?: Request) {
    const { alert, installation } = await loadAlertForActor(actor, id);
    if (alert.status === 'RESOLVED') throw new AppError(400, 'ALERT_RESOLVED', 'Resolved alerts cannot be acknowledged');
    if (alert.status === 'ACKNOWLEDGED') return alert;
    alert.status = 'ACKNOWLEDGED';
    alert.acknowledgedAt = new Date();
    alert.acknowledgedBy = new Types.ObjectId(actor.id);
    alert.meta = { ...(alert.meta as Record<string, unknown> | undefined), acknowledgeNote: note, acknowledgedByName: actor.name };
    await alert.save();
    await auditService.log({
      req,
      userId: actor.id,
      action: 'ALERT_ACKNOWLEDGED',
      entityType: 'Alert',
      entityId: id,
      changes: { installation: String(installation._id), note },
    });
    emitToInstallation(String(installation._id), 'alert:updated', alert.toJSON());
    return alert;
  },

  async resolve(actor: Actor, id: string, note?: string, req?: Request) {
    const { alert, installation } = await loadAlertForActor(actor, id);
    if (alert.status === 'RESOLVED') return alert;
    alert.status = 'RESOLVED';
    alert.resolvedAt = new Date();
    alert.resolvedBy = new Types.ObjectId(actor.id);
    alert.meta = { ...(alert.meta as Record<string, unknown> | undefined), resolutionNote: note, resolvedByName: actor.name };
    await alert.save();
    await faultEngine.recomputeStatus(String(installation._id)).catch(() => undefined);
    await auditService.log({
      req,
      userId: actor.id,
      action: 'ALERT_RESOLVED_MANUAL',
      entityType: 'Alert',
      entityId: id,
      changes: { installation: String(installation._id), note },
    });
    emitToInstallation(String(installation._id), 'alert:updated', alert.toJSON());
    return alert;
  },

  async bulkAcknowledge(actor: Actor, ids: string[], note?: string, req?: Request) {
    const results = await Promise.allSettled(ids.map((id) => this.acknowledge(actor, id, note, req)));
    return {
      acknowledged: results.filter((result) => result.status === 'fulfilled').length,
      failed: results.length - results.filter((result) => result.status === 'fulfilled').length,
    };
  },
};
