import { Router } from 'express';
import { authController } from '../controllers/authController';
import { authenticate, optionalAuth } from '../middleware/auth';
import { authLimiter, generalLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import { changePasswordSchema, loginSchema, registerSchema, updateProfileSchema } from '../validators/auth';

export const authRouter = Router();

authRouter.post('/register', authLimiter, validate({ body: registerSchema }), authController.register);
authRouter.post('/login', authLimiter, validate({ body: loginSchema }), authController.login);
authRouter.post('/refresh', generalLimiter, authController.refresh);
authRouter.post('/logout', optionalAuth, authController.logout);
authRouter.get('/me', authenticate, authController.me);
authRouter.patch('/me', authenticate, validate({ body: updateProfileSchema }), authController.updateProfile);
authRouter.post('/change-password', authenticate, validate({ body: changePasswordSchema }), authController.changePassword);
