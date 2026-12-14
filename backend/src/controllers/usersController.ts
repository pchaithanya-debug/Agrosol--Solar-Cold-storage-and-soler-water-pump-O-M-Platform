import { asyncHandler } from '../utils/asyncHandler';
import { userService } from '../services/userService';
import { created, ok, paginated } from '../utils/response';

export const usersController = {
  list: asyncHandler(async (req, res) => {
    const result = await userService.list(req.query as Record<string, unknown>);
    return paginated(res, result.items, result.meta);
  }),

  options: asyncHandler(async (req, res) => {
    const roles = req.query.roles ? String(req.query.roles).split(',') : (['TECHNICIAN', 'FARMER', 'OWNER'] as const);
    const items = await userService.options(
      roles as Array<'SUPER_ADMIN' | 'OWNER' | 'FARMER' | 'TECHNICIAN' | 'FINANCE'>,
      req.query.search ? String(req.query.search) : undefined,
    );
    return ok(res, items);
  }),

  get: asyncHandler(async (req, res) => {
    return ok(res, await userService.getById(req.params.id));
  }),

  create: asyncHandler(async (req, res) => {
    const user = await userService.create(req.body, req);
    return created(res, user);
  }),

  update: asyncHandler(async (req, res) => {
    const user = await userService.update(req.params.id, req.body, req);
    return ok(res, user);
  }),

  resetPassword: asyncHandler(async (req, res) => {
    await userService.resetPassword(req.params.id, req.body.password, req);
    return ok(res, { reset: true });
  }),
};
