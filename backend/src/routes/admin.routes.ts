import { Router } from 'express';
import { adminController } from '../controllers/adminController';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { listAuditQuery, updateFaultRuleSchema, updateSettingSchema } from '../validators/misc';

export const adminRouter = Router();

adminRouter.use(authenticate, authorize('SUPER_ADMIN'));

adminRouter.get('/settings', adminController.settings);
adminRouter.put('/settings', adminController.updateSettings);
adminRouter.post('/settings/:key/reset', validate({ body: updateSettingSchema.partial() }), adminController.resetSetting);

adminRouter.get('/fault-rules', adminController.faultRules);
adminRouter.get('/fault-rules/:key', adminController.faultRule);
adminRouter.patch('/fault-rules/:key', validate({ body: updateFaultRuleSchema }), adminController.updateFaultRule);
adminRouter.post('/fault-rules/:key/reset', adminController.resetFaultRule);

adminRouter.get('/audit-logs', validate({ query: listAuditQuery }), adminController.auditLogs);
adminRouter.get('/system', adminController.systemStatus);
