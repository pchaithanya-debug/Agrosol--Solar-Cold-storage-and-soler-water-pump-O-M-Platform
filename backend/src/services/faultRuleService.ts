import type { Request } from 'express';
import { FaultRuleModel } from '../models/FaultRule';
import { AppError, forbidden, notFound } from '../utils/AppError';
import { auditService } from './auditService';
import { invalidateRuleCache } from './faultEngine';
import type { Actor } from './installationService';

const MUTABLE = ['thresholdOverride', 'durationSeconds', 'severity', 'enabled', 'autoMaintenance', 'maintenancePriority', 'description'];

export const faultRuleService = {
  async list() {
    return FaultRuleModel.find().sort({ installationType: 1, key: 1 }).lean();
  },

  async get(key: string) {
    const rule = await FaultRuleModel.findOne({ key }).lean();
    if (!rule) throw notFound('Fault rule not found');
    return rule;
  },

  async update(actor: Actor, key: string, input: Record<string, unknown>, req?: Request) {
    if (actor.role !== 'SUPER_ADMIN') throw forbidden('Only the super administrator can change fault rules');
    const rule = await FaultRuleModel.findOne({ key });
    if (!rule) throw notFound('Fault rule not found');
    for (const field of MUTABLE) {
      if (input[field] !== undefined) (rule as unknown as Record<string, unknown>)[field] = input[field];
    }
    await rule.save();
    invalidateRuleCache();
    await auditService.log({
      req,
      action: 'FAULT_RULE_UPDATED',
      entityType: 'FaultRule',
      entityId: key,
      changes: input,
    });
    return rule.toJSON();
  },

  async setEnabled(actor: Actor, key: string, enabled: boolean, req?: Request) {
    return this.update(actor, key, { enabled }, req);
  },

  async reset(actor: Actor, key: string, req?: Request) {
    if (actor.role !== 'SUPER_ADMIN') throw forbidden('Only the super administrator can reset fault rules');
    const rule = await FaultRuleModel.findOne({ key });
    if (!rule) throw notFound('Fault rule not found');
    rule.thresholdOverride = null;
    rule.durationSeconds = 0;
    rule.enabled = true;
    rule.severity = rule.installationType === 'COLD_STORAGE' ? 'WARNING' : 'WARNING';
    await rule.save();
    invalidateRuleCache();
    await auditService.log({ req, action: 'FAULT_RULE_RESET', entityType: 'FaultRule', entityId: key });
    return rule.toJSON();
  },

  async triggerMaintenanceNow(actor: Actor, key: string): Promise<never> {
    if (actor.role !== 'SUPER_ADMIN') throw forbidden('Only the super administrator can trigger maintenance');
    throw new AppError(501, 'NOT_IMPLEMENTED', 'Triggering maintenance from a rule is not supported; raise a maintenance request instead');
  },
};
