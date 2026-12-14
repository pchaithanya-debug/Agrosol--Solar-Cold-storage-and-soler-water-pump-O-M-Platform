import { z } from 'zod';
import { MAINTENANCE_STATUSES, PRIORITIES, SERVICE_BASIS } from '../constants';
import { objectId, optionalDate, paginationQuery } from './common';

export const createMaintenanceSchema = z.object({
  installation: objectId,
  title: z.string().trim().min(3).max(160),
  description: z.string().max(2000).optional(),
  priority: z.enum(PRIORITIES).optional(),
  dueDate: optionalDate,
});

export const listMaintenanceQuery = paginationQuery.extend({
  status: z.enum(MAINTENANCE_STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  installation: objectId.optional(),
  technician: objectId.optional(),
  source: z.enum(['MANUAL', 'ALERT', 'PREVENTIVE']).optional(),
  mine: z.enum(['true', 'false']).optional(),
});

export const assignTechnicianSchema = z.object({
  technicianId: objectId,
  notes: z.string().max(500).optional(),
  dueDate: optionalDate,
});

export const updateMaintenanceStatusSchema = z.object({
  status: z.enum(MAINTENANCE_STATUSES),
  note: z.string().max(1000).optional(),
  diagnosis: z.string().max(2000).optional(),
  resolutionNotes: z.string().max(2000).optional(),
  cancelReason: z.string().max(1000).optional(),
});

export const maintenanceRecordSchema = z.object({
  diagnosis: z.string().max(2000).optional(),
  notes: z.string().max(2000).optional(),
  labourCostPaise: z.coerce.number().int().min(0).optional(),
  activities: z
    .array(
      z.object({
        description: z.string().trim().min(2).max(500),
        performedAt: optionalDate,
      }),
    )
    .optional(),
  componentsReplaced: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        quantity: z.coerce.number().int().min(0).default(1),
        unitCostPaise: z.coerce.number().int().min(0).default(0),
      }),
    )
    .optional(),
  expenses: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(120),
        amountPaise: z.coerce.number().int().min(0),
        note: z.string().max(300).optional(),
      }),
    )
    .optional(),
});

export const createScheduleSchema = z.object({
  installation: objectId,
  name: z.string().trim().min(2).max(120),
  basis: z.enum(SERVICE_BASIS),
  intervalDays: z.coerce.number().int().min(1).max(3650).optional(),
  intervalHours: z.coerce.number().int().min(1).max(100000).optional(),
  autoCreateRequest: z.boolean().optional(),
});

export const updateScheduleSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  intervalDays: z.coerce.number().int().min(1).max(3650).optional(),
  intervalHours: z.coerce.number().int().min(1).max(100000).optional(),
  active: z.boolean().optional(),
  autoCreateRequest: z.boolean().optional(),
});
