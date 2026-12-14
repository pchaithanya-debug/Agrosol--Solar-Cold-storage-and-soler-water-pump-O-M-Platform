import { asyncHandler } from '../utils/asyncHandler';
import { requireUser } from '../middleware/auth';
import { notificationService } from '../services/notificationService';
import { buildPaginationMeta, ok } from '../utils/response';

export const notificationsController = {
  list: asyncHandler(async (req, res) => {
    const result = await notificationService.list(requireUser(req).id, req.query as Record<string, unknown>);
    return res.status(200).json({
      success: true,
      data: result.items,
      meta: { ...buildPaginationMeta(result.page, result.limit, result.total), unread: result.unread },
    });
  }),

  unreadCount: asyncHandler(async (req, res) => {
    return ok(res, { unread: await notificationService.unreadCount(requireUser(req).id) });
  }),

  markRead: asyncHandler(async (req, res) => {
    return ok(res, await notificationService.markRead(requireUser(req).id, req.params.id));
  }),

  markAllRead: asyncHandler(async (req, res) => {
    return ok(res, await notificationService.markAllRead(requireUser(req).id));
  }),
};
