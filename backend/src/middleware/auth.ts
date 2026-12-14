import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { UserModel } from '../models/User';
import { ACCESS_COOKIE } from '../utils/cookies';
import { verifyAccessToken } from '../utils/tokens';
import { AppError, forbidden, unauthorized } from '../utils/AppError';
import type { UserRole } from '../constants';

function extractToken(req: Request): string | undefined {
  const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
  const cookieToken = cookies?.[ACCESS_COOKIE];
  if (cookieToken) return cookieToken;
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7).trim();
  return undefined;
}

export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const token = extractToken(req);
    if (!token) throw unauthorized();
    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw unauthorized('Session expired. Please sign in again.');
    }
    const user = await UserModel.findById(payload.sub).select('name email role active').lean();
    if (!user) throw unauthorized('Account not found');
    if (!user.active) throw forbidden('This account has been deactivated');
    req.user = {
      id: String(user._id),
      role: user.role as UserRole,
      name: user.name,
      email: user.email,
      active: user.active,
    };
    next();
  } catch (error) {
    next(error);
  }
};

export const optionalAuth: RequestHandler = async (req, _res, next) => {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const payload = verifyAccessToken(token);
    const user = await UserModel.findById(payload.sub).select('name email role active').lean();
    if (user?.active) {
      req.user = {
        id: String(user._id),
        role: user.role as UserRole,
        name: user.name,
        email: user.email,
        active: user.active,
      };
    }
    next();
  } catch {
    next();
  }
};

export function authorize(...roles: UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (roles.length && !roles.includes(req.user.role)) {
      return next(forbidden(`This action requires one of the roles: ${roles.join(', ')}`));
    }
    next();
  };
}

export function requireUser(req: Request) {
  if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  return req.user;
}
