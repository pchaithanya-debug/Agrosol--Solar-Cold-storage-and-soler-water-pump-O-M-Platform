import { asyncHandler } from '../utils/asyncHandler';
import { requireUser } from '../middleware/auth';
import { settingsService } from '../services/settingsService';
import { faultRuleService } from '../services/faultRuleService';
import { auditService } from '../services/auditService';
import { simulatorEngine } from '../simulator/engine';
import { mqttService } from '../services/mqttService';
import { UserModel } from '../models/User';
import { InstallationModel } from '../models/Installation';
import { SensorReadingModel } from '../models/SensorReading';
import { AlertModel } from '../models/Alert';
import { env } from '../config/env';
import mongoose from 'mongoose';
import { ok, paginated } from '../utils/response';
import { parsePagination } from '../utils/pagination';
import { buildPaginationMeta } from '../utils/response';

export const adminController = {
  settings: asyncHandler(async (_req, res) => {
    return ok(res, await settingsService.all());
  }),

  updateSettings: asyncHandler(async (req, res) => {
    const updates = Array.isArray(req.body?.settings) ? req.body.settings : [{ key: req.body.key, value: req.body.value }];
    return ok(res, await settingsService.update(requireUser(req), updates, req));
  }),

  resetSetting: asyncHandler(async (req, res) => {
    return ok(res, await settingsService.reset(requireUser(req), req.params.key, req));
  }),

  faultRules: asyncHandler(async (_req, res) => {
    return ok(res, await faultRuleService.list());
  }),

  faultRule: asyncHandler(async (req, res) => {
    return ok(res, await faultRuleService.get(req.params.key));
  }),

  updateFaultRule: asyncHandler(async (req, res) => {
    return ok(res, await faultRuleService.update(requireUser(req), req.params.key, req.body, req));
  }),

  resetFaultRule: asyncHandler(async (req, res) => {
    return ok(res, await faultRuleService.reset(requireUser(req), req.params.key, req));
  }),

  auditLogs: asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 25, 100);
    const query = req.query as Record<string, unknown>;
    const filter: Record<string, unknown> = {};
    if (query.entityType) filter.entityType = query.entityType;
    if (query.action) filter.action = { $regex: String(query.action), $options: 'i' };
    if (query.user) filter.user = query.user;
    if (query.from || query.to) {
      const range: Record<string, Date> = {};
      if (query.from) range.$gte = new Date(String(query.from));
      if (query.to) range.$lte = new Date(String(query.to));
      filter.at = range;
    }
    if (query.search) {
      const term = String(query.search).trim();
      filter.$or = [{ userName: { $regex: term, $options: 'i' } }, { action: { $regex: term, $options: 'i' } }, { entityId: { $regex: term, $options: 'i' } }];
    }
    const result = await auditService.list(filter, skip, limit);
    return paginated(res, result.items, buildPaginationMeta(page, limit, result.total));
  }),

  systemStatus: asyncHandler(async (_req, res) => {
    const [users, installations, readings, openAlerts] = await Promise.all([
      UserModel.countDocuments(),
      InstallationModel.countDocuments(),
      SensorReadingModel.estimatedDocumentCount(),
      AlertModel.countDocuments({ status: { $in: ['OPEN', 'ACKNOWLEDGED'] } }),
    ]);
    return ok(res, {
      app: { name: 'Sunphora API', version: '1.0.0', environment: env.nodeEnv, uptimeSeconds: Math.round(process.uptime()) },
      database: { readyState: mongoose.connection.readyState, name: mongoose.connection.name, host: mongoose.connection.host },
      counts: { users, installations, readings, openAlerts },
      simulator: { ...simulatorEngine.status(), mqttConnected: mqttService.isConnected() },
      mqtt: { enabled: env.mqttEnabled, connected: mqttService.isConnected(), url: env.mqttEnabled ? env.mqttUrl : null },
      memory: process.memoryUsage(),
      node: process.version,
    });
  }),
};
