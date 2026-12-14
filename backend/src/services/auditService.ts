import type { Request } from 'express';
import { AuditLogModel } from '../models/AuditLog';

interface AuditInput {
  req?: Request;
  userId?: string | null;
  userName?: string;
  action: string;
  entityType: string;
  entityId?: string;
  changes?: Record<string, unknown>;
}

export const auditService = {
  async log(input: AuditInput): Promise<void> {
    try {
      const user = input.req?.user;
      await AuditLogModel.create({
        user: input.userId ?? user?.id ?? undefined,
        userName: input.userName ?? user?.name ?? 'System',
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        changes: input.changes,
        ip: input.req?.ip,
        userAgent: input.req?.headers['user-agent'],
        at: new Date(),
      });
    } catch (error) {
      console.error('[audit] failed to write audit log', error);
    }
  },

  async list(filter: Record<string, unknown>, skip: number, limit: number) {
    const [items, total] = await Promise.all([
      AuditLogModel.find(filter).sort({ at: -1 }).skip(skip).limit(limit).lean(),
      AuditLogModel.countDocuments(filter),
    ]);
    return { items, total };
  },
};
