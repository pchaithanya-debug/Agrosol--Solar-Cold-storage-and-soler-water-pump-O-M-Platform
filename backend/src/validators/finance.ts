import { z } from 'zod';
import { LOAN_STATUSES, PAYMENT_FREQUENCIES, PAYMENT_METHODS } from '../constants';
import { objectId, optionalDate, paginationQuery } from './common';

export const createPlanSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().max(1000).optional(),
  annualInterestRate: z.coerce.number().min(0).max(100),
  tenureMonths: z.coerce.number().int().min(1).max(360),
  frequency: z.enum(PAYMENT_FREQUENCIES).optional(),
  subsidyPercent: z.coerce.number().min(0).max(100).optional(),
  minAmountPaise: z.coerce.number().int().min(0).optional(),
  maxAmountPaise: z.coerce.number().int().min(100),
  minDownPaymentPercent: z.coerce.number().min(0).max(100).optional(),
  processingFeePercent: z.coerce.number().min(0).max(100).optional(),
  active: z.boolean().optional(),
});

export const updatePlanSchema = createPlanSchema.partial();

export const applyLoanSchema = z.object({
  installationId: objectId,
  planId: objectId,
  equipmentCostPaise: z.coerce.number().int().min(100),
  requestedAmountPaise: z.coerce.number().int().min(100),
  downPaymentPaise: z.coerce.number().int().min(0).optional(),
  purpose: z.string().max(1000).optional(),
  documents: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(200),
        note: z.string().max(500).optional(),
        url: z.string().url().optional(),
      }),
    )
    .optional(),
});

export const reviewLoanSchema = z.object({
  action: z.enum(['UNDER_REVIEW', 'APPROVE', 'REJECT']),
  approvedAmountPaise: z.coerce.number().int().min(0).optional(),
  rejectionReason: z.string().max(1000).optional(),
  notes: z.string().max(1000).optional(),
});

export const listLoansQuery = paginationQuery.extend({
  status: z.enum(LOAN_STATUSES).optional(),
  farmer: objectId.optional(),
  installation: objectId.optional(),
});

export const recordPaymentSchema = z.object({
  loanId: objectId,
  instalmentNo: z.coerce.number().int().min(1).optional(),
  amountPaise: z.coerce.number().int().min(1),
  method: z.enum(PAYMENT_METHODS).optional(),
  reference: z.string().trim().max(120).optional(),
  paidAt: optionalDate,
  note: z.string().max(500).optional(),
});
