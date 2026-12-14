import { Router } from 'express';
import { maintenanceController } from '../controllers/maintenanceController';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import {
  assignTechnicianSchema,
  createMaintenanceSchema,
  createScheduleSchema,
  listMaintenanceQuery,
  maintenanceRecordSchema,
  updateMaintenanceStatusSchema,
  updateScheduleSchema,
} from '../validators/maintenance';

export const maintenanceRouter = Router();

maintenanceRouter.use(authenticate);

maintenanceRouter.get('/schedules', maintenanceController.listSchedules);
maintenanceRouter.post(
  '/schedules',
  authorize('SUPER_ADMIN', 'OWNER'),
  validate({ body: createScheduleSchema }),
  maintenanceController.createSchedule,
);
maintenanceRouter.patch(
  '/schedules/:id',
  authorize('SUPER_ADMIN', 'OWNER'),
  validate({ body: updateScheduleSchema }),
  maintenanceController.updateSchedule,
);

maintenanceRouter.get('/', validate({ query: listMaintenanceQuery }), maintenanceController.list);
maintenanceRouter.post('/', validate({ body: createMaintenanceSchema }), maintenanceController.create);
maintenanceRouter.get('/:id', maintenanceController.get);
maintenanceRouter.post(
  '/:id/assign',
  authorize('SUPER_ADMIN', 'OWNER'),
  validate({ body: assignTechnicianSchema }),
  maintenanceController.assign,
);
maintenanceRouter.patch(
  '/:id/status',
  validate({ body: updateMaintenanceStatusSchema }),
  maintenanceController.updateStatus,
);
maintenanceRouter.get('/:id/record', maintenanceController.getRecord);
maintenanceRouter.put(
  '/:id/record',
  validate({ body: maintenanceRecordSchema }),
  maintenanceController.saveRecord,
);
