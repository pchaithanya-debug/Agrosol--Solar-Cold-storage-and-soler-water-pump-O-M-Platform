import { z } from 'zod';
import { ALERT_SEVERITIES, ALERT_STATUSES, SIMULATION_SCENARIOS } from '../constants';
import { objectId, paginationQuery } from './common';

export const listAlertsQuery = paginationQuery.extend({
  status: z.enum(ALERT_STATUSES).optional(),
  severity: z.enum(ALERT_SEVERITIES).optional(),
  installation: objectId.optional(),
  ruleKey: z.string().optional(),
});

export const alertActionSchema = z.object({
  note: z.string().max(500).optional(),
});

export const updateFaultRuleSchema = z.object({
  enabled: z.boolean().optional(),
  severity: z.enum(ALERT_SEVERITIES).optional(),
  thresholdOverride: z.union([z.coerce.number(), z.null()]).optional(),
  durationSeconds: z.coerce.number().int().min(0).max(86400).optional(),
  autoMaintenance: z.boolean().optional(),
  maintenancePriority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  description: z.string().max(500).optional(),
});

export const listNotificationsQuery = paginationQuery.extend({
  unread: z.enum(['true', 'false']).optional(),
  category: z.string().optional(),
});

export const updateSettingSchema = z.object({
  value: z.unknown(),
  description: z.string().max(500).optional(),
});

export const startSimulationSchema = z.object({
  installationId: objectId.optional(),
  scenario: z.enum(SIMULATION_SCENARIOS).optional(),
  intervalMs: z.coerce.number().int().min(3000).max(3600000).optional(),
});

export const analyticsQuery = z
  .object({
    from: z.string().optional(),
    to: z.string().optional(),
    installation: objectId.optional(),
    installationId: objectId.optional(),
    type: z.enum(['COLD_STORAGE', 'WATER_PUMP']).optional(),
    district: z.string().optional(),
  })
  .passthrough();

export const listAuditQuery = paginationQuery.extend({
  entityType: z.string().optional(),
  action: z.string().optional(),
  user: objectId.optional(),
});
