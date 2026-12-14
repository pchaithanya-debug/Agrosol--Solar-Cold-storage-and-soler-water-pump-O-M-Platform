import type { Request } from 'express';
import { UserModel } from '../models/User';
import { InstallationModel } from '../models/Installation';
import { MaintenanceRequestModel } from '../models/MaintenanceRequest';
import { AppError, notFound } from '../utils/AppError';
import type { UserRole } from '../constants';
import { parsePagination, parseSort } from '../utils/pagination';
import { buildPaginationMeta } from '../utils/response';
import { auditService } from './auditService';
import { toSafeUser } from './authService';

const SORTABLE = ['createdAt', 'name', 'email', 'role', 'active', 'lastLoginAt'];

export const userService = {
  async list(query: Record<string, unknown>) {
    const { page, limit, skip } = parsePagination(query);
    const filter: Record<string, unknown> = {};
    if (query.role) filter.role = query.role;
    if (query.active !== undefined) filter.active = query.active === 'true';
    if (query.search) {
      const term = String(query.search).trim();
      filter.$or = [
        { name: { $regex: term, $options: 'i' } },
        { email: { $regex: term, $options: 'i' } },
        { phone: { $regex: term, $options: 'i' } },
      ];
    }
    const sort = parseSort(query.sort, SORTABLE);
    const [items, total] = await Promise.all([
      UserModel.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      UserModel.countDocuments(filter),
    ]);
    return {
      items: items.map((u) => toSafeUser(u as never)),
      meta: buildPaginationMeta(page, limit, total),
    };
  },

  async options(roles: UserRole[], search?: string) {
    const filter: Record<string, unknown> = { active: true, role: { $in: roles } };
    if (search) {
      filter.$or = [
        { name: { $regex: String(search), $options: 'i' } },
        { email: { $regex: String(search), $options: 'i' } },
      ];
    }
    const users = await UserModel.find(filter).select('name email role active phone address').sort({ name: 1 }).limit(200).lean();
    return users.map((u) => toSafeUser(u as never));
  },

  async getById(id: string) {
    const user = await UserModel.findById(id).lean();
    if (!user) throw notFound('User not found');
    return toSafeUser(user as never);
  },

  async create(
    input: {
      name: string;
      email: string;
      password: string;
      role: UserRole;
      phone?: string;
      address?: Record<string, string>;
    },
    req?: Request,
  ) {
    const existing = await UserModel.findOne({ email: input.email }).lean();
    if (existing) throw new AppError(409, 'DUPLICATE_EMAIL', 'An account with this email already exists');
    const user = await UserModel.create({
      name: input.name,
      email: input.email,
      passwordHash: input.password,
      role: input.role,
      phone: input.phone,
      address: input.address,
    });
    await auditService.log({
      req,
      action: 'USER_CREATED',
      entityType: 'User',
      entityId: String(user._id),
      changes: { email: user.email, role: user.role },
    });
    return toSafeUser(user as never);
  },

  async update(
    id: string,
    input: { name?: string; phone?: string; role?: UserRole; active?: boolean; address?: Record<string, string> },
    req?: Request,
  ) {
    const user = await UserModel.findById(id);
    if (!user) throw notFound('User not found');
    const changes: Record<string, unknown> = {};
    if (input.name !== undefined && input.name !== user.name) {
      user.name = input.name;
      changes.name = input.name;
    }
    if (input.phone !== undefined) user.phone = input.phone;
    if (input.role !== undefined && input.role !== user.role) {
      changes.role = { from: user.role, to: input.role };
      user.role = input.role;
    }
    if (input.active !== undefined && input.active !== user.active) {
      changes.active = { from: user.active, to: input.active };
      user.active = input.active;
    }
    if (input.address !== undefined) user.address = { ...(user.address ?? {}), ...input.address };
    await user.save();
    await auditService.log({
      req,
      action: input.role && changes.role ? 'USER_ROLE_CHANGED' : 'USER_UPDATED',
      entityType: 'User',
      entityId: id,
      changes,
    });
    return toSafeUser(user as never);
  },

  async resetPassword(id: string, password: string, req?: Request) {
    const user = await UserModel.findById(id);
    if (!user) throw notFound('User not found');
    user.passwordHash = password;
    await user.save();
    await auditService.log({ req, action: 'USER_PASSWORD_RESET', entityType: 'User', entityId: id });
  },

  async assertExists(id: string, role?: UserRole) {
    const user = await UserModel.findById(id).lean();
    if (!user) throw new AppError(400, 'INVALID_USER', 'Referenced user does not exist');
    if (role && user.role !== role) {
      throw new AppError(400, 'INVALID_USER_ROLE', `User ${user.name} is not a ${role}`);
    }
    return user;
  },

  async techniciansAndFarmers() {
    return this.options(['TECHNICIAN', 'FARMER'] as UserRole[]);
  },

  async scopedInstallationIds(userId: string): Promise<string[]> {
    const [owned, assignedTasks] = await Promise.all([
      InstallationModel.find({ $or: [{ owner: userId }, { farmer: userId }] }).select('_id').lean(),
      MaintenanceRequestModel.find({ assignedTechnician: userId }).select('installation').lean(),
    ]);
    const ids = new Set<string>();
    owned.forEach((i) => ids.add(String(i._id)));
    assignedTasks.forEach((m) => ids.add(String(m.installation)));
    return [...ids];
  },
};
