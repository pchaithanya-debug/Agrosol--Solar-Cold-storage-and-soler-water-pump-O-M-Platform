import { asyncHandler } from '../utils/asyncHandler';
import { requireUser } from '../middleware/auth';
import { authService } from '../services/authService';
import { created, ok } from '../utils/response';
import { REFRESH_COOKIE, clearAuthCookies, setAuthCookies } from '../utils/cookies';
import { unauthorized } from '../utils/AppError';

export const authController = {
  register: asyncHandler(async (req, res) => {
    const result = await authService.register(req.body, req);
    setAuthCookies(res, result.tokens.accessToken, result.tokens.refreshToken);
    return created(res, { user: result.user });
  }),

  login: asyncHandler(async (req, res) => {
    const result = await authService.login(req.body.email, req.body.password, req);
    setAuthCookies(res, result.tokens.accessToken, result.tokens.refreshToken);
    return ok(res, { user: result.user });
  }),

  refresh: asyncHandler(async (req, res) => {
    const token = req.cookies?.[REFRESH_COOKIE] ?? req.body?.refreshToken;
    if (!token) throw unauthorized('No refresh token provided');
    const result = await authService.refresh(token);
    setAuthCookies(res, result.tokens.accessToken, result.tokens.refreshToken);
    return ok(res, { user: result.user });
  }),

  logout: asyncHandler(async (req, res) => {
    await authService.logout(req);
    clearAuthCookies(res);
    return ok(res, { loggedOut: true });
  }),

  me: asyncHandler(async (req, res) => {
    const user = requireUser(req);
    const profile = await authService.me(user.id);
    return ok(res, profile);
  }),

  updateProfile: asyncHandler(async (req, res) => {
    const user = requireUser(req);
    const profile = await authService.updateProfile(user.id, req.body, req);
    return ok(res, profile);
  }),

  changePassword: asyncHandler(async (req, res) => {
    const user = requireUser(req);
    await authService.changePassword(user.id, req.body.currentPassword, req.body.newPassword, req);
    return ok(res, { changed: true });
  }),
};
