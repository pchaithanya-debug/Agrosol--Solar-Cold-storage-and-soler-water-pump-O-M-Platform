import { asyncHandler } from '../utils/asyncHandler';
import { requireUser } from '../middleware/auth';
import { simulationService } from '../services/simulationService';
import { ok } from '../utils/response';

export const simulationController = {
  catalog: asyncHandler(async (_req, res) => {
    return ok(res, simulationService.catalog());
  }),

  status: asyncHandler(async (req, res) => {
    return ok(res, await simulationService.status(requireUser(req)));
  }),

  start: asyncHandler(async (req, res) => {
    return ok(res, await simulationService.control(requireUser(req), 'start', req.body?.intervalMs, req));
  }),

  stop: asyncHandler(async (req, res) => {
    return ok(res, await simulationService.control(requireUser(req), 'stop', undefined, req));
  }),

  tick: asyncHandler(async (req, res) => {
    return ok(res, await simulationService.control(requireUser(req), 'tick', undefined, req));
  }),

  setScenario: asyncHandler(async (req, res) => {
    return ok(
      res,
      await simulationService.setScenario(requireUser(req), req.params.id, req.body.scenario, req.body.note, req),
    );
  }),

  setEnabled: asyncHandler(async (req, res) => {
    return ok(res, await simulationService.setEnabled(requireUser(req), req.params.id, Boolean(req.body.enabled), req));
  }),

  history: asyncHandler(async (req, res) => {
    return ok(res, await simulationService.history(requireUser(req), req.params.id));
  }),
};
