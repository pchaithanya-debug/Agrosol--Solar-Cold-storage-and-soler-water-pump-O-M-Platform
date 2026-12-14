import { asyncHandler } from '../utils/asyncHandler';
import { requireUser } from '../middleware/auth';
import { analyticsService } from '../services/analyticsService';
import { ok } from '../utils/response';

export const analyticsController = {
  dashboard: asyncHandler(async (req, res) => {
    return ok(res, await analyticsService.dashboard(requireUser(req)));
  }),

  energy: asyncHandler(async (req, res) => {
    return ok(res, await analyticsService.energy(requireUser(req), req.query as Record<string, unknown>));
  }),

  water: asyncHandler(async (req, res) => {
    return ok(res, await analyticsService.water(requireUser(req), req.query as Record<string, unknown>));
  }),

  maintenance: asyncHandler(async (req, res) => {
    return ok(res, await analyticsService.maintenance(requireUser(req), req.query as Record<string, unknown>));
  }),

  finance: asyncHandler(async (req, res) => {
    return ok(res, await analyticsService.finance(requireUser(req), req.query as Record<string, unknown>));
  }),

  installations: asyncHandler(async (req, res) => {
    return ok(res, await analyticsService.installations(requireUser(req), req.query as Record<string, unknown>));
  }),
};
