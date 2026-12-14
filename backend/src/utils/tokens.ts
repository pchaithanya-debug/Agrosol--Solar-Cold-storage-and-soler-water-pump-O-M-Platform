import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import type { UserRole } from '../constants';

export interface TokenPayload {
  sub: string;
  role: UserRole;
  email: string;
  type: 'access' | 'refresh';
  tokenVersion?: number;
}

export function signAccessToken(userId: string, role: UserRole, email: string): string {
  const options: SignOptions = { expiresIn: env.accessTokenTtl as SignOptions['expiresIn'] };
  return jwt.sign({ sub: userId, role, email, type: 'access' }, env.jwtAccessSecret, options);
}

export function signRefreshToken(userId: string, role: UserRole, email: string): string {
  const options: SignOptions = { expiresIn: `${env.refreshTokenTtlDays}d` as SignOptions['expiresIn'] };
  return jwt.sign({ sub: userId, role, email, type: 'refresh' }, env.jwtRefreshSecret, options);
}

export function verifyAccessToken(token: string): TokenPayload {
  const payload = jwt.verify(token, env.jwtAccessSecret) as TokenPayload;
  if (payload.type !== 'access') throw new Error('Invalid token type');
  return payload;
}

export function verifyRefreshToken(token: string): TokenPayload {
  const payload = jwt.verify(token, env.jwtRefreshSecret) as TokenPayload;
  if (payload.type !== 'refresh') throw new Error('Invalid token type');
  return payload;
}
