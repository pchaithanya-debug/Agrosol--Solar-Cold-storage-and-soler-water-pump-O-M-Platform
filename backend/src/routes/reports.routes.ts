import { Router } from 'express';
import { reportsController } from '../controllers/reportsController';
import { authenticate } from '../middleware/auth';

export const reportsRouter = Router();

reportsRouter.use(authenticate);

reportsRouter.get('/installations.csv', reportsController.installations);
reportsRouter.get('/alerts.csv', reportsController.alerts);
reportsRouter.get('/maintenance.csv', reportsController.maintenance);
reportsRouter.get('/usage.csv', reportsController.usage);
reportsRouter.get('/loans.csv', reportsController.loans);
reportsRouter.get('/payments.csv', reportsController.payments);
reportsRouter.get('/installations/:id.pdf', reportsController.installationPdf);
