import { z } from 'zod';

export const objectId = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid identifier');

export const optionalObjectId = objectId.optional();

export const paginationQuery = z
  .object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    search: z.string().trim().max(120).optional(),
    sort: z.string().trim().max(120).optional(),
    from: z.string().optional(),
    to: z.string().optional(),
  })
  .passthrough();

export const idParams = z.object({ id: objectId });

export const dateString = z.string().refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid date');

export const optionalDate = dateString.optional();

export const positiveIntPaise = z.coerce.number().int().min(0);
