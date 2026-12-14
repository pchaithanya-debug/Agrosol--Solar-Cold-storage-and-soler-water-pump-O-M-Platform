import { Schema, model, type InferSchemaType } from 'mongoose';
import { PAYMENT_FREQUENCIES, REPAYMENT_STATUSES, type PaymentFrequency, type RepaymentStatus } from '../constants';
import { applyJsonTransform } from './plugins';

const instalmentSchema = new Schema(
  {
    no: { type: Number, required: true },
    dueDate: { type: Date, required: true },
    principalPaise: { type: Number, required: true, min: 0 },
    interestPaise: { type: Number, required: true, min: 0 },
    totalPaise: { type: Number, required: true, min: 0 },
    paidPaise: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: [...REPAYMENT_STATUSES], default: 'PENDING' },
    paidAt: { type: Date },
  },
  { _id: false },
);

const repaymentScheduleSchema = new Schema(
  {
    loan: { type: Schema.Types.ObjectId, ref: 'LoanApplication', required: true, unique: true, index: true },
    frequency: { type: String, enum: [...PAYMENT_FREQUENCIES], default: 'MONTHLY' },
    instalments: { type: [instalmentSchema], default: [] },
    totals: {
      principalPaise: { type: Number, default: 0 },
      interestPaise: { type: Number, default: 0 },
      totalPaise: { type: Number, default: 0 },
    },
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

applyJsonTransform(repaymentScheduleSchema);

export type RepaymentSchedule = InferSchemaType<typeof repaymentScheduleSchema> & {
  frequency: PaymentFrequency;
  instalments: Array<{ status: RepaymentStatus } & Record<string, unknown>>;
};
export const RepaymentScheduleModel = model<RepaymentSchedule>('RepaymentSchedule', repaymentScheduleSchema);
