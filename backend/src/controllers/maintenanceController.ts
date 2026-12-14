import { asyncHandler } from '../utils/asyncHandler';
import { requireUser } from '../middleware/auth';
import { maintenanceService } from '../services/maintenanceService';
import { created, ok, paginated } from '../utils/response';

export const maintenanceController = {
  list: asyncHandler(async (req, res) => {
    const result = await maintenanceService.list(requireUser(req), req.query as Record<string, unknown>);
    return paginated(res, result.items, result.meta);
  }),

  get: asyncHandler(async (req, res) => {
    return ok(res, await maintenanceService.getById(requireUser(req), req.params.id));
  }),

  create: asyncHandler(async (req, res) => {
    return created(res, await maintenanceService.create(requireUser(req), req.body, req));
  }),

  assign: asyncHandler(async (req, res) => {
    return ok(res, await maintenanceService.assign(requireUser(req), req.params.id, req.body, req));
  }),

  updateStatus: asyncHandler(async (req, res) => {
    return ok(res, await maintenanceService.updateStatus(requireUser(req), req.params.id, req.body, req));
  }),

  saveRecord: asyncHandler(async (req, res) => {
    return ok(res, await maintenanceService.saveRecord(requireUser(req), req.params.id, req.body, req));
  }),

  getRecord: asyncHandler(async (req, res) => {
    return ok(res, await maintenanceService.getRecord(requireUser(req), req.params.id));
  }),

  listSchedules: asyncHandler(async (req, res) => {
    return ok(res, await maintenanceService.listSchedules(requireUser(req), req.query as Record<string, unknown>));
  }),

  createSchedule: asyncHandler(async (req, res) => {
    return created(res, await maintenanceService.createSchedule(requireUser(req), req.body, req));
  }),

  updateSchedule: asyncHandler(async (req, res) => {
    return ok(res, await maintenanceService.updateSchedule(requireUser(req), req.params.id, req.body, req));
  }),
};
