import { Router } from 'express';
import { simulationController } from '../controllers/simulationController';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { startSimulationSchema } from '../validators/misc';

export const simulationRouter = Router();

simulationRouter.use(authenticate);

simulationRouter.get('/catalog', simulationController.catalog);
simulationRouter.get('/status', authorize('SUPER_ADMIN'), simulationController.status);
simulationRouter.post('/start', authorize('SUPER_ADMIN'), validate({ body: startSimulationSchema }), simulationController.start);
simulationRouter.post('/stop', authorize('SUPER_ADMIN'), simulationController.stop);
simulationRouter.post('/tick', authorize('SUPER_ADMIN'), simulationController.tick);
