import { Router } from 'express';
import { notificationsController } from '../controllers/notificationsController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { listNotificationsQuery } from '../validators/misc';

export const notificationsRouter = Router();

notificationsRouter.use(authenticate);

notificationsRouter.get('/', validate({ query: listNotificationsQuery }), notificationsController.list);
notificationsRouter.get('/unread-count', notificationsController.unreadCount);
notificationsRouter.post('/:id/read', notificationsController.markRead);
notificationsRouter.post('/read-all', notificationsController.markAllRead);
