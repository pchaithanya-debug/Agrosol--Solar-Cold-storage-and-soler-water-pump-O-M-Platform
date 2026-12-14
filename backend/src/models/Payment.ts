import { Schema, model, type InferSchemaType } from 'mongoose';
import { PAYMENT_METHODS, type PaymentMethod } from '../constants';
import { applyJsonTransform } from './plugins';

const paymentSchema = new Schema(
  {
    loan: { type: Schema.Types.ObjectId, ref: 'LoanApplication', required: true, index: true },
    schedule: { type: Schema.Types.ObjectId, ref: 'RepaymentSchedule' },
    instalmentNo: { type: Number, min: 1 },
    amountPaise: { type: Number, required: true, min: 1 },
    paidAt: { type: Date, default: Date.now },
    method: { type: String, enum: [...PAYMENT_METHODS], default: 'SIMULATED' },
    reference: { type: String },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    note: { type: String },
  },
  { timestamps: true },
);

paymentSchema.index({ loan: 1, paidAt: -1 });

applyJsonTransform(paymentSchema);

export type Payment = InferSchemaType<typeof paymentSchema> & { method: PaymentMethod };
export const PaymentModel = model<Payment>('Payment', paymentSchema);
