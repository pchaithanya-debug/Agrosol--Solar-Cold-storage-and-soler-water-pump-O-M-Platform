import { Schema, model, type InferSchemaType } from 'mongoose';
import { PAYMENT_FREQUENCIES, type PaymentFrequency } from '../constants';
import { applyJsonTransform } from './plugins';

const financingPlanSchema = new Schema(
  {
    name: { type: String, required: true },
    description: { type: String },
    annualInterestRate: { type: Number, required: true, min: 0, max: 100 },
    tenureMonths: { type: Number, required: true, min: 1 },
    frequency: { type: String, enum: [...PAYMENT_FREQUENCIES], default: 'MONTHLY' },
    subsidyPercent: { type: Number, default: 0, min: 0, max: 100 },
    minAmountPaise: { type: Number, default: 0, min: 0 },
    maxAmountPaise: { type: Number, required: true, min: 100 },
    minDownPaymentPercent: { type: Number, default: 0, min: 0, max: 100 },
    processingFeePercent: { type: Number, default: 0, min: 0, max: 100 },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

applyJsonTransform(financingPlanSchema);

export type FinancingPlan = InferSchemaType<typeof financingPlanSchema> & { frequency: PaymentFrequency };
export const FinancingPlanModel = model<FinancingPlan>('FinancingPlan', financingPlanSchema);
