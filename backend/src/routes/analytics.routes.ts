import { Router } from 'express';
import { analyticsController } from '../controllers/analyticsController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { analyticsQuery } from '../validators/misc';

export const analyticsRouter = Router();

analyticsRouter.use(authenticate);

analyticsRouter.get('/dashboard', analyticsController.dashboard);
analyticsRouter.get('/energy', validate({ query: analyticsQuery }), analyticsController.energy);
analyticsRouter.get('/water', validate({ query: analyticsQuery }), analyticsController.water);
analyticsRouter.get('/maintenance', validate({ query: analyticsQuery }), analyticsController.maintenance);
analyticsRouter.get('/finance', validate({ query: analyticsQuery }), analyticsController.finance);
analyticsRouter.get('/installations', validate({ query: analyticsQuery }), analyticsController.installations);
