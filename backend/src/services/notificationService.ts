import { NotificationModel } from '../models/Notification';
import type { NotificationCategory, NotificationSeverity } from '../constants';
import { emitToUser } from './realtime';
import { parsePagination } from '../utils/pagination';

interface NotifyInput {
  userId: string;
  category: NotificationCategory;
  severity?: NotificationSeverity;
  title: string;
  message: string;
  link?: string;
  meta?: Record<string, unknown>;
}

export const notificationService = {
  async create(input: NotifyInput) {
    const notification = await NotificationModel.create({
      user: input.userId,
      category: input.category,
      severity: input.severity ?? 'INFO',
      title: input.title,
      message: input.message,
      link: input.link,
      meta: input.meta,
    });
    emitToUser(input.userId, 'notification:new', notification.toJSON());
    return notification;
  },

  async createMany(inputs: NotifyInput[]) {
    const results = [];
    for (const input of inputs) {
      results.push(await this.create(input));
    }
    return results;
  },

  async notifyUsers(userIds: Array<string | undefined | null>, payload: Omit<NotifyInput, 'userId'>) {
    const unique = [...new Set(userIds.filter(Boolean) as string[])];
    return this.createMany(unique.map((userId) => ({ ...payload, userId })));
  },

  async list(userId: string, query: Record<string, unknown>) {
    const { page, limit, skip } = parsePagination(query, 20, 100);
    const filter: Record<string, unknown> = { user: userId };
    if (query.unread === 'true') filter.readAt = null;
    if (query.category) filter.category = query.category;
    const [items, total, unread] = await Promise.all([
      NotificationModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      NotificationModel.countDocuments(filter),
      NotificationModel.countDocuments({ user: userId, readAt: null }),
    ]);
    return { items, total, unread, page, limit };
  },

  async unreadCount(userId: string) {
    return NotificationModel.countDocuments({ user: userId, readAt: null });
  },

  async markRead(userId: string, id: string) {
    return NotificationModel.findOneAndUpdate(
      { _id: id, user: userId },
      { $set: { readAt: new Date() } },
      { new: true },
    );
  },

  async markAllRead(userId: string) {
    return NotificationModel.updateMany({ user: userId, readAt: null }, { $set: { readAt: new Date() } });
  },
};
