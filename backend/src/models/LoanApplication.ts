import { Schema, model, type InferSchemaType } from 'mongoose';
import { LOAN_STATUSES, PAYMENT_FREQUENCIES, type LoanStatus, type PaymentFrequency } from '../constants';
import { applyJsonTransform } from './plugins';

const documentSchema = new Schema(
  {
    name: { type: String, required: true },
    note: { type: String },
    url: { type: String },
  },
  { _id: false },
);

const loanApplicationSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    farmer: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    installation: { type: Schema.Types.ObjectId, ref: 'Installation', required: true, index: true },
    plan: { type: Schema.Types.ObjectId, ref: 'FinancingPlan', required: true },
    equipmentCostPaise: { type: Number, required: true, min: 0 },
    downPaymentPaise: { type: Number, default: 0, min: 0 },
    requestedAmountPaise: { type: Number, required: true, min: 0 },
    approvedAmountPaise: { type: Number, default: 0, min: 0 },
    subsidyPaise: { type: Number, default: 0, min: 0 },
    principalPaise: { type: Number, default: 0, min: 0 },
    annualInterestRate: { type: Number, required: true, min: 0 },
    tenureMonths: { type: Number, required: true, min: 1 },
    frequency: { type: String, enum: [...PAYMENT_FREQUENCIES], default: 'MONTHLY' },
    status: { type: String, enum: [...LOAN_STATUSES], default: 'SUBMITTED', index: true },
    documents: { type: [documentSchema], default: [] },
    purpose: { type: String },
    appliedAt: { type: Date, default: Date.now },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    rejectionReason: { type: String },
    totalPayablePaise: { type: Number, default: 0 },
    outstandingBalancePaise: { type: Number, default: 0 },
    repaymentSchedule: { type: Schema.Types.ObjectId, ref: 'RepaymentSchedule' },
    notes: { type: String },
  },
  { timestamps: true },
);

loanApplicationSchema.index({ farmer: 1, status: 1 });
loanApplicationSchema.index({ status: 1, appliedAt: -1 });

applyJsonTransform(loanApplicationSchema);

export type LoanApplication = InferSchemaType<typeof loanApplicationSchema> & {
  status: LoanStatus;
  frequency: PaymentFrequency;
};
export const LoanApplicationModel = model<LoanApplication>('LoanApplication', loanApplicationSchema);
