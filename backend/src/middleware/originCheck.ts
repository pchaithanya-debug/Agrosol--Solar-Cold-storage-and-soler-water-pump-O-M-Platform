import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { forbidden } from '../utils/AppError';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function isAllowedOrigin(origin: string): boolean {
  if (env.frontendOrigins.includes(origin)) return true;
  try {
    const hostname = new URL(origin).hostname.toLowerCase();
    if (hostname === 'localhost' || hostname === '127.0.0.1') return true;
    return env.frontendOriginSuffixes.some((suffix) => hostname.endsWith(suffix.toLowerCase()));
  } catch {
    return false;
  }
}

export const originCheck: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();
  const origin = req.headers.origin;
  if (!origin) return next();
  const host = req.headers.host;
  if (isAllowedOrigin(origin)) return next();
  if (host && (origin === `http://${host}` || origin === `https://${host}`)) return next();
  return next(forbidden('Request origin is not allowed'));
};
