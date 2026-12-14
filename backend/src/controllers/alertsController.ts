import { asyncHandler } from '../utils/asyncHandler';
import { requireUser } from '../middleware/auth';
import { alertsService } from '../services/alertsService';
import { ok } from '../utils/response';

export const alertsController = {
  list: asyncHandler(async (req, res) => {
    const result = await alertsService.list(requireUser(req), req.query as Record<string, unknown>);
    return res.status(200).json({ success: true, data: result.items, meta: result.meta, summary: result.summary });
  }),

  get: asyncHandler(async (req, res) => {
    return ok(res, await alertsService.getById(requireUser(req), req.params.id));
  }),

  acknowledge: asyncHandler(async (req, res) => {
    return ok(res, await alertsService.acknowledge(requireUser(req), req.params.id, req.body?.note, req));
  }),

  resolve: asyncHandler(async (req, res) => {
    return ok(res, await alertsService.resolve(requireUser(req), req.params.id, req.body?.note, req));
  }),

  bulkAcknowledge: asyncHandler(async (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : [];
    return ok(res, await alertsService.bulkAcknowledge(requireUser(req), ids, req.body?.note, req));
  }),
};
