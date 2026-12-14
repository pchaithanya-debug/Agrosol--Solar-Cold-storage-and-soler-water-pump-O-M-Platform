import type { RequestHandler } from 'express';
import { parseCookieHeader } from '../utils/cookies';

export const cookies: RequestHandler = (req, _res, next) => {
  req.cookies = parseCookieHeader(req.headers.cookie);
  next();
};
