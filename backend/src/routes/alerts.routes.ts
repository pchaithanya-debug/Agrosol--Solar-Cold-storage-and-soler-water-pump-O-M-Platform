import { Router } from 'express';
import { alertsController } from '../controllers/alertsController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { alertActionSchema, listAlertsQuery } from '../validators/misc';

export const alertsRouter = Router();

alertsRouter.use(authenticate);

alertsRouter.get('/', validate({ query: listAlertsQuery }), alertsController.list);
alertsRouter.post('/bulk-acknowledge', alertsController.bulkAcknowledge);
alertsRouter.get('/:id', alertsController.get);
alertsRouter.post('/:id/acknowledge', validate({ body: alertActionSchema }), alertsController.acknowledge);
alertsRouter.post('/:id/resolve', validate({ body: alertActionSchema }), alertsController.resolve);
