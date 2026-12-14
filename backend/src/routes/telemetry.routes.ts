import { Router } from 'express';
import { telemetryController } from '../controllers/telemetryController';
import { optionalAuth } from '../middleware/auth';
import { generalLimiter } from '../middleware/rateLimit';

export const telemetryRouter = Router();

telemetryRouter.post('/ingest', generalLimiter, optionalAuth, telemetryController.ingest);
