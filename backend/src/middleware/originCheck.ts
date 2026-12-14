import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { forbidden } from '../utils/AppError';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export const originCheck: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();
  const origin = req.headers.origin;
  if (!origin) return next();
  const host = req.headers.host;
  const allowed = env.frontendOrigins;
  if (allowed.includes(origin)) return next();
  if (host && (origin === `http://${host}` || origin === `https://${host}`)) return next();
  return next(forbidden('Request origin is not allowed'));
};
