import bcrypt from 'bcryptjs';
import type { Request } from 'express';
import { UserModel, type User, type UserDoc } from '../models/User';
import { AppError, conflict, unauthorized } from '../utils/AppError';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/tokens';
import type { UserRole } from '../constants';
import { auditService } from './auditService';
import { notificationService } from './notificationService';

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string | null;
  address?: { village?: string | null; district?: string | null; state?: string | null } | null;
  active: boolean;
  lastLoginAt?: Date | null;
  createdAt?: Date;
}

export function toSafeUser(user: Partial<User> & { _id: unknown; role: UserRole }): SafeUser {
  return {
    id: String(user._id),
    name: user.name ?? '',
    email: user.email ?? '',
    role: user.role,
    phone: user.phone,
    address: user.address as SafeUser['address'],
    active: user.active ?? true,
    lastLoginAt: user.lastLoginAt,
    createdAt: (user as { createdAt?: Date }).createdAt,
  };
}

function tokensFor(user: Pick<User, 'role' | 'email'> & { _id: unknown }) {
  const id = String(user._id);
  return {
    accessToken: signAccessToken(id, user.role as UserRole, user.email),
    refreshToken: signRefreshToken(id, user.role as UserRole, user.email),
  };
}

export const authService = {
  async register(input: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    address?: { village?: string; district?: string; state?: string };
    role?: 'FARMER' | 'OWNER';
  }, req?: Request) {
    const existing = await UserModel.findOne({ email: input.email }).lean();
    if (existing) throw conflict('An account with this email already exists');
    const user = await UserModel.create({
      name: input.name,
      email: input.email,
      passwordHash: input.password,
      role: input.role ?? 'FARMER',
      phone: input.phone,
      address: input.address,
    });
    await auditService.log({
      req,
      userId: String(user._id),
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: String(user._id),
      changes: { email: user.email, role: user.role },
    });
    const adminIds = await UserModel.find({ role: 'SUPER_ADMIN', active: true }).select('_id').lean();
    await notificationService.notifyUsers(
      adminIds.map((a) => String(a._id)),
      {
        category: 'SYSTEM',
        severity: 'INFO',
        title: 'New account registered',
        message: `${user.name} (${user.role}) created an account.`,
        link: '/users',
      },
    );
    return { user: toSafeUser(user), tokens: tokensFor(user) };
  },

  async login(email: string, password: string, req?: Request) {
    const user = await UserModel.findOne({ email }).select('+passwordHash');
    if (!user) throw unauthorized('Invalid email or password');
    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) throw unauthorized('Invalid email or password');
    if (!user.active) throw new AppError(403, 'ACCOUNT_DISABLED', 'This account has been deactivated');
    user.lastLoginAt = new Date();
    await user.save();
    await auditService.log({
      req,
      userId: String(user._id),
      userName: user.name,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: String(user._id),
      changes: { email: user.email },
    });
    return { user: toSafeUser(user), tokens: tokensFor(user) };
  },

  async refresh(refreshToken: string) {
    let payload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw unauthorized('Session expired. Please sign in again.');
    }
    const user = await UserModel.findById(payload.sub).select('name email role active phone address lastLoginAt createdAt').lean();
    if (!user || !user.active) throw unauthorized('Account is not available');
    return { user: toSafeUser(user), tokens: tokensFor(user) };
  },

  async me(userId: string) {
    const user = await UserModel.findById(userId).select('name email role active phone address lastLoginAt createdAt').lean();
    if (!user) throw unauthorized('Account not found');
    return toSafeUser(user);
  },

  async updateProfile(userId: string, input: { name?: string; phone?: string; address?: Record<string, string> }, req?: Request) {
    const user = await UserModel.findById(userId);
    if (!user) throw unauthorized('Account not found');
    if (input.name !== undefined) user.name = input.name;
    if (input.phone !== undefined) user.phone = input.phone;
    if (input.address !== undefined) user.address = { ...(user.address ?? {}), ...input.address };
    await user.save();
    await auditService.log({ req, action: 'PROFILE_UPDATED', entityType: 'User', entityId: userId });
    return toSafeUser(user.toObject() as Partial<User> & { _id: unknown; role: UserRole });
  },

  async changePassword(userId: string, currentPassword: string, newPassword: string, req?: Request) {
    const user = await UserModel.findById(userId).select('+passwordHash');
    if (!user) throw unauthorized('Account not found');
    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) throw new AppError(400, 'INVALID_PASSWORD', 'Current password is incorrect');
    user.passwordHash = newPassword;
    await user.save();
    await auditService.log({ req, action: 'PASSWORD_CHANGED', entityType: 'User', entityId: userId });
  },

  async logout(req?: Request) {
    if (req?.user) {
      await auditService.log({ req, action: 'USER_LOGOUT', entityType: 'User', entityId: req.user.id });
    }
  },
};
