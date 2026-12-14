import crypto from 'crypto';
import type { Request, RequestHandler } from 'express';

declare module 'express-serve-static-core' {
  interface Request {
    requestId?: string;
  }
}

export const requestContext: RequestHandler = (req: Request, res, next) => {
  req.requestId = req.headers['x-request-id']?.toString() || crypto.randomUUID();
  res.setHeader('x-request-id', req.requestId);
  const start = Date.now();
  res.on('finish', () => {
    if (res.statusCode >= 500) {
      console.error(`[${req.requestId}] ${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`);
    }
  });
  next();
};
